/*
 * bridge-sim.js: cycle accurate JavaScript simulation of the Verilog modules
 * in rtl/: uart_rx, uart_tx, uart_cmd, spi_slave, regfile, bridge_top, plus
 * async_fifo and bridge_fifo_top for the dual clock version.
 *
 * The module state machines, bit widths, resets, nonblocking update order and
 * fixed point arithmetic follow the Verilog files line by line. Host stimulus
 * (bit banged UART frames and SPI mode 0 frames) is scheduled in nanoseconds
 * and sampled on the 24 MHz base tick (12 MHz plain bridge clock, 12 MHz UART
 * domain and 24 MHz core domain in the FIFO version).
 *
 * No Verilog compiler runs in the browser. This module is the browser model;
 * the repo testbenches remain the proof for the RTL.
 */

export const UART_HZ = 12_000_000;
export const CORE_HZ = 24_000_000;
export const BAUD = 115_200;
export const FIFO_AW = 4;
export const FIFO_DEPTH = 1 << FIFO_AW;
export const BASE_NS = 1e9 / CORE_HZ;
export const UART_CLK_NS = 1e9 / UART_HZ;
export const BIT_NS = 1e9 / BAUD;

const DIV = Math.floor(UART_HZ / BAUD);
const HALF = DIV > 1 ? Math.floor(DIV / 2) : 1;
const CW = Math.ceil(Math.log2(DIV));
const CNT_MASK = (1 << CW) - 1;
const PTR_BITS = FIFO_AW + 1;
const PTR_MASK = (1 << PTR_BITS) - 1;

const mask = (v, bits) => v & ((1 << bits) - 1);
const hex = (v, n = 2) => v.toString(16).toUpperCase().padStart(n, "0");

export function resetUartRx() {
  return { sync: 3, state: 0, cnt: 0, bitIdx: 0, sh: 0, data: 0, valid: 0, frameErr: 0 };
}
export function resetUartTx() {
  return { state: 0, tx: 1, busy: 0, frame: 0x3ff, bitIdx: 0, cnt: 0 };
}
export function resetUartCmd() {
  return { state: 0, txData: 0, txStart: 0, addr: 0, we: 0, wdata: 0, cmdErr: 0, txBusy: 0 };
}
export function resetRegFile() {
  return { cfg: 0, dat: 0, status: 0 };
}
export function resetSpi() {
  return { sckSync: 0, csSync: 7, miso: 0, addr: 0, we: 0, wdata: 0, frameDone: 0,
    bitCnt: 0, sh: 0, phase: 0, rw: 0, txSh: 0, loadTx: 0 };
}
export function resetFifo() {
  return { mem: new Uint8Array(FIFO_DEPTH), wrBin: 0, wrGray: 0, wrFull: 0,
    rdGraySync1: 0, rdGraySync2: 0, rdBin: 0, rdGray: 0, rdEmpty: 1,
    wrGraySync1: 0, wrGraySync2: 0 };
}

function stepUartRx(s, rxPin) {
  const rxBit = (s.sync >> 1) & 1;
  const n = { ...s, valid: 0, frameErr: 0, sync: ((s.sync & 1) << 1) | (rxPin ? 1 : 0) };
  switch (s.state) {
    case 0:
      if (!rxBit) { n.state = 1; n.cnt = HALF - 1; }
      break;
    case 1:
      if (s.cnt === 0) {
        if (!rxBit) { n.state = 2; n.cnt = DIV - 1; n.bitIdx = 0; } else n.state = 0;
      } else n.cnt = (s.cnt - 1) & CNT_MASK;
      break;
    case 2:
      if (s.cnt === 0) {
        n.sh = ((rxBit << 7) | (s.sh >>> 1)) & 0xff;
        n.cnt = DIV - 1;
        if (s.bitIdx === 7) n.state = 3; else n.bitIdx = s.bitIdx + 1;
      } else n.cnt = (s.cnt - 1) & CNT_MASK;
      break;
    case 3:
      if (s.cnt === 0) {
        if (rxBit) { n.data = s.sh; n.valid = 1; } else n.frameErr = 1;
        n.state = 0;
      } else n.cnt = (s.cnt - 1) & CNT_MASK;
      break;
    default:
      n.state = 0;
  }
  return n;
}

function stepUartTx(s, start, data) {
  const n = { ...s };
  if (s.state === 0) {
    n.tx = 1;
    n.busy = 0;
    if (start) {
      n.frame = 0x200 | ((data & 0xff) << 1);
      n.bitIdx = 0;
      n.cnt = DIV - 1;
      n.busy = 1;
      n.state = 1;
    }
  } else {
    n.tx = s.frame & 1;
    if (s.cnt === 0) {
      n.frame = 0x200 | (s.frame >>> 1);
      n.cnt = DIV - 1;
      if (s.bitIdx === 9) { n.state = 0; n.busy = 0; } else n.bitIdx = s.bitIdx + 1;
    } else n.cnt = (s.cnt - 1) & CNT_MASK;
  }
  return n;
}

function cmdReady(s) {
  return s.state === 0 || s.state === 1 || s.state === 2 || s.state === 3 ? 1 : 0;
}

function stepUartCmd(s, inp) {
  const n = { ...s, txStart: 0, we: 0, cmdErr: 0 };
  switch (s.state) {
    case 0:
      if (inp.rxValid) {
        if (inp.rxData === 0x01) n.state = 1;
        else if (inp.rxData === 0x02) n.state = 3;
        else n.cmdErr = 1;
      }
      break;
    case 1:
      if (inp.rxValid) { n.addr = inp.rxData & 0x7f; n.state = 2; }
      break;
    case 2:
      if (inp.rxValid) { n.wdata = inp.rxData & 0xff; n.we = 1; n.state = 0; }
      break;
    case 3:
      if (inp.rxValid) { n.addr = inp.rxData & 0x7f; n.state = 4; }
      break;
    case 4:
      if (!inp.txBusy) { n.txData = inp.rdata & 0xff; n.state = 5; }
      break;
    case 5:
      n.txStart = 1;
      n.state = 0;
      break;
    default:
      n.state = 0;
  }
  return n;
}

function statusNext(rf, evt) {
  return (rf.status |
    (evt.cmdErr ? 0x08 : 0) |
    (evt.frameErr ? 0x04 : 0) |
    (evt.spiEvt ? 0x02 : 0) |
    (evt.uartEvt ? 0x01 : 0)) & 0xff;
}

function readRegfile(rf, addr, evt) {
  switch (addr & 0x7f) {
    case 0x00: return 0x5a;
    case 0x01: return rf.cfg;
    case 0x02: return statusNext(rf, evt);
    case 0x03: return rf.dat;
    default: return 0x00;
  }
}

function stepRegFile(rf, inp) {
  const n = { ...rf };
  const sn = statusNext(rf, inp);
  n.status = sn;
  if (inp.we) {
    switch (inp.waddr & 0x7f) {
      case 0x01: n.cfg = inp.wdata & 0x03; break;
      case 0x02: n.status = sn & (~inp.wdata & 0x0f); break;
      case 0x03: n.dat = inp.wdata & 0xff; break;
      default: break;
    }
  }
  return n;
}

function stepSpi(s, inp) {
  const n = { ...s, we: 0, frameDone: 0 };
  n.sckSync = (((s.sckSync & 3) << 1) | (inp.sck ? 1 : 0)) & 7;
  n.csSync = (((s.csSync & 3) << 1) | (inp.csN ? 1 : 0)) & 7;
  const sckRise = ((s.sckSync >> 1) & 1) && !((s.sckSync >> 2) & 1);
  const sckFall = !((s.sckSync >> 1) & 1) && ((s.sckSync >> 2) & 1);
  const csFall = ((s.csSync >> 1) & 1) && !((s.csSync >> 2) & 1);
  const csAct = !((s.csSync >> 1) & 1);

  if (s.loadTx) { n.txSh = inp.rdata & 0xff; n.loadTx = 0; }
  if (csFall) {
    n.bitCnt = 0; n.sh = 0; n.phase = 0; n.rw = 0; n.txSh = 0; n.loadTx = 0; n.miso = 0;
  } else if (csAct && sckRise) {
    n.sh = (((s.sh & 0x7f) << 1) | (inp.mosi ? 1 : 0)) & 0xff;
    if (s.bitCnt === 7) {
      n.bitCnt = 0;
      if (!s.phase) {
        n.rw = (s.sh >> 6) & 1;
        n.addr = (((s.sh & 0x3f) << 1) | (inp.mosi ? 1 : 0)) & 0x7f;
        n.phase = 1;
        n.loadTx = 1;
      } else {
        n.phase = 0;
        if (!s.rw) {
          n.wdata = (((s.sh & 0x7f) << 1) | (inp.mosi ? 1 : 0)) & 0xff;
          n.we = 1;
        }
        n.frameDone = 1;
      }
    } else n.bitCnt = s.bitCnt + 1;
  } else if (csAct && sckFall) {
    n.miso = (s.txSh >> 7) & 1;
    n.txSh = (s.txSh << 1) & 0xff;
  }
  return n;
}

function fifoReadData(f) {
  return f.mem[f.rdBin & (FIFO_DEPTH - 1)] & 0xff;
}
function fifoLevel(f) {
  return (f.wrBin - f.rdBin) & PTR_MASK;
}
function stepFifoWrite(f, wrEn, wrData) {
  const wrFire = wrEn && !f.wrFull;
  const wrBinNext = (f.wrBin + (wrFire ? 1 : 0)) & PTR_MASK;
  const wrGrayNext = (wrBinNext >>> 1) ^ wrBinNext;
  const inv = ((~f.rdGraySync2) & PTR_MASK);
  const fullCompare = ((inv & (3 << (FIFO_AW - 1))) | (f.rdGraySync2 & ((1 << (FIFO_AW - 1)) - 1))) & PTR_MASK;
  const wrFullNext = wrGrayNext === fullCompare ? 1 : 0;
  if (wrFire) f.mem[f.wrBin & (FIFO_DEPTH - 1)] = wrData & 0xff;
  return {
    wrBin: wrBinNext, wrGray: wrGrayNext, wrFull: wrFullNext,
    rdGraySync1: f.rdGray, rdGraySync2: f.rdGraySync1,
  };
}
function stepFifoRead(f, rdEn) {
  const rdFire = rdEn && !f.rdEmpty;
  const rdBinNext = (f.rdBin + (rdFire ? 1 : 0)) & PTR_MASK;
  const rdGrayNext = (rdBinNext >>> 1) ^ rdBinNext;
  const rdEmptyNext = rdGrayNext === f.wrGraySync2 ? 1 : 0;
  return {
    rdBin: rdBinNext, rdGray: rdGrayNext, rdEmpty: rdEmptyNext,
    wrGraySync1: f.wrGray, wrGraySync2: f.wrGraySync1,
  };
}

export class BridgeSim {
  constructor(mode = "plain") {
    this.mode = mode === "fifo" ? "fifo" : "plain";
    this.coreEnabled = true;
    this.reset();
  }

  setMode(mode) {
    this.mode = mode === "fifo" ? "fifo" : "plain";
    this.reset();
  }

  reset() {
    this.tick = 0;
    this.schedule = { uart_rx_pin: [], spi_sck: [], spi_cs_n: [], spi_mosi: [] };
    this.hostEndNs = 0;
    this.coreEnabled = true;
    this.pins = { uart_rx_pin: 1, spi_sck: 0, spi_cs_n: 1, spi_mosi: 0 };
    this.plain = {
      rx: resetUartRx(), tx: resetUartTx(), cmd: resetUartCmd(),
      spi: resetSpi(), rf: resetRegFile(), hb: 0, led: 0,
    };
    this.fifo = {
      rx: resetUartRx(), tx: resetUartTx(), cmd: resetUartCmd(),
      spi: resetSpi(), rf: resetRegFile(), cmdFifo: resetFifo(), respFifo: resetFifo(),
      txBusySync: 0, frameErrSync: 0, hb: 0, led: 0,
    };
    this.signals = this.mode === "fifo"
      ? ["uart_rx_pin", "uart_tx_pin", "spi_cs_n", "spi_sck", "spi_mosi", "spi_miso", "cmd_full", "resp_full"]
      : ["uart_rx_pin", "uart_tx_pin", "spi_cs_n", "spi_sck", "spi_mosi", "spi_miso"];
    this.trace = {};
    this.signals.forEach((s) => { this.trace[s] = []; });
    this.events = [];
    this.markers = [];
    this.snapshots = [];
    this.snapshotKeys = new Set();
    this.spiSamples = [];
    this.spiSampleQueue = [];
    this.txPending = null;
    this.spiStartTicks = null;
    this.spiFrameStart = null;
    this.lastStateKey = "";
    this.record(0);
    this.pushSnapshot(0);
  }

  timeNs(tick = this.tick) {
    return tick * BASE_NS;
  }

  currentSignals() {
    if (this.mode === "fifo") {
      const f = this.fifo;
      return {
        uart_rx_pin: this.pins.uart_rx_pin,
        uart_tx_pin: f.tx.tx,
        spi_cs_n: this.pins.spi_cs_n,
        spi_sck: this.pins.spi_sck,
        spi_mosi: this.pins.spi_mosi,
        spi_miso: f.spi.miso,
        cmd_full: f.cmdFifo.wrFull,
        resp_full: f.respFifo.wrFull,
      };
    }
    const p = this.plain;
    return {
      uart_rx_pin: this.pins.uart_rx_pin,
      uart_tx_pin: p.tx.tx,
      spi_cs_n: this.pins.spi_cs_n,
      spi_sck: this.pins.spi_sck,
      spi_mosi: this.pins.spi_mosi,
      spi_miso: p.spi.miso,
    };
  }

  record(tick) {
    const time = tick * BASE_NS;
    const sig = this.currentSignals();
    for (const name of this.signals) {
      const arr = this.trace[name];
      const v = sig[name] ? 1 : 0;
      if (!arr.length || arr[arr.length - 1].v !== v) arr.push({ t: time, v });
    }
  }

  snapshotState(tick) {
    const time = tick * BASE_NS;
    if (this.mode === "fifo") {
      const st = this.fifo;
      return {
        t: time, mode: "fifo", rf: { ...st.rf },
        cmdFifo: { wrBin: st.cmdFifo.wrBin, rdBin: st.cmdFifo.rdBin, wrGray: st.cmdFifo.wrGray,
          rdGray: st.cmdFifo.rdGray, wrFull: st.cmdFifo.wrFull, rdEmpty: st.cmdFifo.rdEmpty,
          wrFullFlag: st.cmdFifo.wrFull, level: fifoLevel(st.cmdFifo) },
        respFifo: { wrBin: st.respFifo.wrBin, rdBin: st.respFifo.rdBin, wrGray: st.respFifo.wrGray,
          rdGray: st.respFifo.rdGray, wrFull: st.respFifo.wrFull, rdEmpty: st.respFifo.rdEmpty,
          level: fifoLevel(st.respFifo) },
        uartRx: { state: st.rx.state, valid: st.rx.valid, frameErr: st.rx.frameErr, data: st.rx.data },
        uartTx: { state: st.tx.state, busy: st.tx.busy, tx: st.tx.tx },
        cmd: { state: st.cmd.state, ready: cmdReady(st.cmd), addr: st.cmd.addr, we: st.cmd.we,
          wdata: st.cmd.wdata, txData: st.cmd.txData, txStart: st.cmd.txStart, cmdErr: st.cmd.cmdErr },
        spi: { phase: st.spi.phase, bitCnt: st.spi.bitCnt, addr: st.spi.addr, rw: st.spi.rw,
          we: st.spi.we, wdata: st.spi.wdata, frameDone: st.spi.frameDone, miso: st.spi.miso },
        coreTxBusy: ((st.txBusySync >> 1) & 1) | st.respFifo.wrFull,
      };
    }
    const st = this.plain;
    return {
      t: time, mode: "plain", rf: { ...st.rf },
      uartRx: { state: st.rx.state, valid: st.rx.valid, frameErr: st.rx.frameErr, data: st.rx.data },
      uartTx: { state: st.tx.state, busy: st.tx.busy, tx: st.tx.tx },
      cmd: { state: st.cmd.state, ready: cmdReady(st.cmd), addr: st.cmd.addr, we: st.cmd.we,
        wdata: st.cmd.wdata, txData: st.cmd.txData, txStart: st.cmd.txStart, cmdErr: st.cmd.cmdErr },
      spi: { phase: st.spi.phase, bitCnt: st.spi.bitCnt, addr: st.spi.addr, rw: st.spi.rw,
        we: st.spi.we, wdata: st.spi.wdata, frameDone: st.spi.frameDone, miso: st.spi.miso },
      coreTxBusy: st.tx.busy,
    };
  }

  pushSnapshot(tick) {
    const s = this.snapshotState(tick);
    const key = JSON.stringify({
      rf: s.rf, uartRx: [s.uartRx.state, s.uartRx.valid, s.uartRx.frameErr, s.uartRx.data],
      uartTx: [s.uartTx.state, s.uartTx.busy, s.uartTx.tx],
      cmd: [s.cmd.state, s.cmd.addr, s.cmd.we, s.cmd.wdata, s.cmd.txData, s.cmd.txStart, s.cmd.cmdErr],
      spi: [s.spi.phase, s.spi.bitCnt, s.spi.addr, s.spi.rw, s.spi.we, s.spi.wdata, s.spi.frameDone, s.spi.miso],
      coreTxBusy: s.coreTxBusy,
      cmdFifo: s.cmdFifo ? [s.cmdFifo.wrBin, s.cmdFifo.rdBin, s.cmdFifo.wrFull, s.cmdFifo.rdEmpty] : null,
      respFifo: s.respFifo ? [s.respFifo.wrBin, s.respFifo.rdBin, s.respFifo.wrFull, s.respFifo.rdEmpty] : null,
    });
    if (key !== this.lastStateKey) {
      this.lastStateKey = key;
      s.key = key;
      this.snapshots.push(s);
    }
  }

  stateAt(timeNs) {
    const arr = this.snapshots;
    if (!arr.length) return this.snapshotState(this.tick);
    let lo = 0, hi = arr.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].t <= timeNs + 1e-6) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return arr[ans];
  }

  setCoreEnabled(on) {
    if (this.mode === "fifo") this.coreEnabled = !!on;
  }

  schedulePin(pin, t, v) {
    this.schedule[pin].push({ t, v: v ? 1 : 0 });
  }

  scheduleUartByte(byte, startT) {
    const b = byte & 0xff;
    this.schedulePin("uart_rx_pin", startT, 0);
    for (let i = 0; i < 8; i++) this.schedulePin("uart_rx_pin", startT + (1 + i) * BIT_NS, (b >> i) & 1);
    this.schedulePin("uart_rx_pin", startT + 9 * BIT_NS, 1);
    return startT + 10 * BIT_NS;
  }

  scheduleUartBytes(bytes, startT) {
    let t = startT;
    const marks = [];
    for (const b of bytes) {
      marks.push({ kind: "UART RX", label: hex(b), startT: t, endT: t + 10 * BIT_NS });
      t = this.scheduleUartByte(b, t);
    }
    this.markers.push(...marks);
    this.hostEndNs = Math.max(this.hostEndNs, t);
    return t;
  }

  scheduleSpiFrame(addr, rw, data, startT) {
    const b1 = ((rw ? 1 : 0) << 7) | (addr & 0x7f);
    const din = data & 0xff;
    const TBIT = 1000.0;
    let t = startT;
    this.schedulePin("spi_cs_n", t, 0);
    t += TBIT;
    for (let b = 7; b >= 0; b--) {
      this.schedulePin("spi_mosi", t, (b1 >> b) & 1);
      t += TBIT;
      this.schedulePin("spi_sck", t, 1);
      t += TBIT;
      this.schedulePin("spi_sck", t, 0);
    }
    const samples = [];
    for (let b = 7; b >= 0; b--) {
      this.schedulePin("spi_mosi", t, (din >> b) & 1);
      t += TBIT;
      this.schedulePin("spi_sck", t, 1);
      t += TBIT;
      samples.push({ t: t - 0.5, bit: b });
      this.schedulePin("spi_sck", t, 0);
    }
    t += TBIT;
    this.schedulePin("spi_cs_n", t, 1);
    t += TBIT * 3.0;
    this.spiSampleQueue.push({ startT, endT: t, samples, addr, rw, data: din, byte: 0, mask: 0 });
    this.spiSampleQueue.sort((a, b) => a.startT - b.startT);
    this.markers.push({ kind: "SPI", label: (rw ? "RD " : "WR ") + hex(addr) + (rw ? "" : " " + hex(din)), startT, endT: t });
    this.hostEndNs = Math.max(this.hostEndNs, t);
    return t;
  }

  nextStartTime() {
    const now = this.tick * BASE_NS;
    return Math.max(now + 450, this.hostEndNs + 350);
  }

  sendUartRaw(bytes, settleNs = 120_000) {
    const start = this.nextStartTime();
    const end = this.scheduleUartBytes(bytes, start);
    this.runTo(end + settleNs);
    return end;
  }

  sendUartWrite(addr, data) {
    return this.sendUartRaw([0x01, addr & 0x7f, data & 0xff], 120_000);
  }

  sendUartRead(addr) {
    return this.sendUartRaw([0x02, addr & 0x7f], 180_000);
  }

  sendUartBadOpcode(op = 0x09) {
    return this.sendUartRaw([op & 0xff], 120_000);
  }

  sendUartBurstReads(addr, count = 5, settleNs = 650_000) {
    const start = this.nextStartTime();
    const bytes = [];
    for (let i = 0; i < count; i++) bytes.push(0x02, addr & 0x7f);
    const end = this.scheduleUartBytes(bytes, start);
    const settle = this.mode === "fifo" && !this.coreEnabled ? 50_000 : Math.max(settleNs, count * 100_000);
    this.runTo(end + settle);
    return end;
  }

  sendSpiRead(addr) {
    const start = this.nextStartTime();
    const end = this.scheduleSpiFrame(addr, 1, 0, start);
    this.runTo(end + 150_000);
    return end;
  }

  sendSpiWrite(addr, data) {
    const start = this.nextStartTime();
    const end = this.scheduleSpiFrame(addr, 0, data, start);
    this.runTo(end + 150_000);
    return end;
  }

  drain(extraNs = 500_000) {
    this.runTo(this.tick * BASE_NS + extraNs);
  }

  applyPins(now) {
    for (const pin of Object.keys(this.schedule)) {
      const arr = this.schedule[pin];
      while (arr.length && arr[0].t <= now + 1e-7) {
        this.pins[pin] = arr.shift().v;
      }
    }
  }

  processSpiSamples(now) {
    for (const q of this.spiSampleQueue) {
      while (q.byte < q.samples.length && q.samples[q.byte].t <= now + 1e-7) {
        const s = q.samples[q.byte];
        const bit = this.mode === "fifo" ? this.fifo.spi.miso : this.plain.spi.miso;
        if (bit) q.mask |= 1 << s.bit;
        q.byte += 1;
      }
      if (q.byte === 8 && !q.done) {
        q.done = true;
        this.spiSamples.push({ startT: q.startT, t: now, addr: q.addr, rw: q.rw, tx: q.data, rx: q.mask & 0xff });
      }
    }
  }

  stepPlain() {
    const st = this.plain;
    const rx = st.rx, tx = st.tx, cmd = st.cmd, spi = st.spi, rf = st.rf;
    const evt = { uartEvt: rx.valid, spiEvt: spi.frameDone, frameErr: rx.frameErr, cmdErr: cmd.cmdErr };
    const uRdata = readRegfile(rf, cmd.addr, evt);
    const sRdata = readRegfile(rf, spi.addr, evt);
    const sWe = spi.we, uWe = cmd.we;
    const waddr = sWe ? spi.addr : cmd.addr;
    const wdata = sWe ? spi.wdata : cmd.wdata;
    const nRx = stepUartRx(rx, this.pins.uart_rx_pin);
    const nTx = stepUartTx(tx, cmd.txStart, cmd.txData);
    const nCmd = stepUartCmd(cmd, { rxValid: rx.valid, rxData: rx.data, txBusy: tx.busy, rdata: uRdata });
    const nSpi = stepSpi(spi, { sck: this.pins.spi_sck, csN: this.pins.spi_cs_n, mosi: this.pins.spi_mosi, rdata: sRdata });
    const nRf = stepRegFile(rf, { ...evt, we: sWe | uWe, waddr, wdata });
    this.captureEdges({
      now: this.tick * BASE_NS,
      rxOld: rx, rxNew: nRx,
      txOld: tx, txNew: nTx, txData: cmd.txStart ? cmd.txData : null,
      spiOld: spi, spiNew: nSpi,
      cmdOld: cmd, cmdNew: nCmd,
    });
    st.rx = nRx; st.tx = nTx; st.cmd = nCmd; st.spi = nSpi; st.rf = nRf;
    if (st.hb === 6_000_000 - 1) { st.hb = 0; st.led = st.led ? 0 : 1; } else st.hb++;
  }

  // Core domain edge. Reads the pre-edge snapshot `old` and returns partial updates.
  stepCore(old) {
    const cmdFifo = old.cmdFifo, respFifo = old.respFifo;
    const cmdEmpty = cmdFifo.rdEmpty;
    const cmdData = fifoReadData(cmdFifo);
    const cmdPop = (!cmdEmpty && cmdReady(old.cmd)) ? 1 : 0;
    const coreTxBusy = (((old.txBusySync >> 1) & 1) | respFifo.wrFull) ? 1 : 0;
    const cmd = old.cmd, rf = old.rf, spi = old.spi;
    const evt = { uartEvt: cmdPop, spiEvt: spi.frameDone,
      frameErr: (old.frameErrSync >> 1) & 1, cmdErr: cmd.cmdErr };
    const uRdata = readRegfile(rf, cmd.addr, evt);
    const sRdata = readRegfile(rf, spi.addr, evt);
    const sWe = spi.we, uWe = cmd.we;
    const waddr = sWe ? spi.addr : cmd.addr;
    const wdata = sWe ? spi.wdata : cmd.wdata;
    const nCmd = stepUartCmd(cmd, { rxValid: cmdPop, rxData: cmdData, txBusy: coreTxBusy, rdata: uRdata });
    const nSpi = stepSpi(spi, { sck: this.pins.spi_sck, csN: this.pins.spi_cs_n, mosi: this.pins.spi_mosi, rdata: sRdata });
    const nRf = stepRegFile(rf, { ...evt, we: sWe | uWe, waddr, wdata });
    const now = this.tick * BASE_NS;
    this.captureEdges({
      now, rxOld: old.rx, rxNew: old.rx,
      txOld: old.tx, txNew: old.tx, txData: null,
      spiOld: spi, spiNew: nSpi, cmdOld: cmd, cmdNew: nCmd,
    });
    const cmdRead = stepFifoRead(cmdFifo, cmdPop);
    const respWrite = stepFifoWrite(respFifo, cmd.txStart, cmd.txData);
    return {
      cmd: nCmd, spi: nSpi, rf: nRf, cmdRead, respWrite, cmdPop,
      txBusySync: (((old.txBusySync & 1) << 1) | (old.tx.busy ? 1 : 0)) & 3,
      frameErrSync: (((old.frameErrSync & 1) << 1) | (old.rx.frameErr ? 1 : 0)) & 3,
      hb: old.hb === CORE_HZ / 2 - 1 ? 0 : old.hb + 1,
      led: old.hb === CORE_HZ / 2 - 1 ? (old.led ? 0 : 1) : old.led,
    };
  }

  // UART domain edge. Reads the same pre-edge snapshot `old`.
  stepUart(old) {
    const rx = old.rx, tx = old.tx;
    const respFifo = old.respFifo, cmdFifo = old.cmdFifo;
    const respEmpty = respFifo.rdEmpty;
    const respData = fifoReadData(respFifo);
    const respPop = (!respEmpty && !tx.busy) ? 1 : 0;
    const nRx = stepUartRx(rx, this.pins.uart_rx_pin);
    const nTx = stepUartTx(tx, respPop, respData);
    const now = this.tick * BASE_NS;
    this.captureEdges({
      now, rxOld: rx, rxNew: nRx,
      txOld: tx, txNew: nTx, txData: respPop ? respData : null,
      spiOld: old.spi, spiNew: old.spi, cmdOld: old.cmd, cmdNew: old.cmd,
    });
    const cmdWrite = stepFifoWrite(cmdFifo, rx.valid, rx.data);
    const respRead = stepFifoRead(respFifo, respPop);
    return { rx: nRx, tx: nTx, cmdWrite, respRead };
  }

  commitFifo(old, coreN, uartN) {
    const st = this.fifo;
    st.rx = uartN ? uartN.rx : old.rx;
    st.tx = uartN ? uartN.tx : old.tx;
    if (coreN) {
      st.cmd = coreN.cmd; st.spi = coreN.spi; st.rf = coreN.rf;
      st.txBusySync = coreN.txBusySync; st.frameErrSync = coreN.frameErrSync;
      st.hb = coreN.hb; st.led = coreN.led;
    }
    st.cmdFifo = { ...old.cmdFifo };
    if (coreN) Object.assign(st.cmdFifo, coreN.cmdRead);
    if (uartN) Object.assign(st.cmdFifo, uartN.cmdWrite);
    st.respFifo = { ...old.respFifo };
    if (coreN) Object.assign(st.respFifo, coreN.respWrite);
    if (uartN) Object.assign(st.respFifo, uartN.respRead);
  }

  captureEdges({ now, rxOld, rxNew, txOld, txNew, txData, spiOld, spiNew, cmdOld, cmdNew }) {
    const csFell = this.pins.spi_cs_n === 0 && this.spiStartTicks === null;
    if (csFell) this.spiStartTicks = this.tick;
    if (this.pins.spi_cs_n === 1) this.spiStartTicks = null;

    if (rxOld && rxNew && rxNew.valid && !rxOld.valid) {
      const end = now;
      this.events.push({
        t: end, type: "uart_rx", data: rxNew.data,
        startT: end - 10 * BIT_NS + UART_CLK_NS,
      });
    }
    if (txOld && txNew) {
      if (!txOld.busy && txNew.busy) {
        this.txPending = { data: txData === null ? 0 : txData, startT: now, startTick: this.tick };
      } else if (txOld.busy && !txNew.busy && this.txPending) {
        const p = this.txPending;
        this.txPending = null;
        this.events.push({ t: now, type: "uart_tx", data: p.data, startT: p.startT });
      }
    }
    if (spiOld && spiNew && spiNew.frameDone && !spiOld.frameDone) {
      const startT = this.spiStartTicks !== null ? this.spiStartTicks * BASE_NS : now - 50_000;
      this.events.push({
        t: now, type: "spi", startT,
        rw: spiOld.rw, addr: spiOld.addr,
        data: spiOld.rw ? null : spiNew.wdata,
      });
    }
    if (cmdOld && cmdNew && cmdNew.cmdErr && !cmdOld.cmdErr) {
      this.events.push({ t: now, type: "cmd_err" });
    }
    if (cmdOld && cmdNew && cmdNew.we && !cmdOld.we) {
      this.events.push({ t: now, type: "reg_write", addr: cmdNew.addr, data: cmdNew.wdata, bus: "UART" });
    }
    if (spiOld && spiNew && spiNew.we && !spiOld.we) {
      this.events.push({ t: now, type: "reg_write", addr: spiOld.addr, data: spiNew.wdata, bus: "SPI" });
    }
  }

  runTo(endNs) {
    const target = Math.max(this.tick + 1, Math.ceil(endNs / BASE_NS));
    let guard = 0;
    while (this.tick < target) {
      const now = this.tick * BASE_NS;
      this.applyPins(now);
      if (this.mode === "fifo") {
        const st = this.fifo;
        const old = {
          rx: st.rx, tx: st.tx, cmd: st.cmd, spi: st.spi, rf: st.rf,
          cmdFifo: st.cmdFifo, respFifo: st.respFifo,
          txBusySync: st.txBusySync, frameErrSync: st.frameErrSync,
          hb: st.hb, led: st.led,
        };
        const coreN = this.coreEnabled ? this.stepCore(old) : null;
        const uartN = this.tick % 2 === 0 ? this.stepUart(old) : null;
        this.commitFifo(old, coreN, uartN);
      } else if (this.tick % 2 === 0) {
        this.stepPlain();
      }
      this.processSpiSamples(now);
      this.record(this.tick);
      this.pushSnapshot(this.tick);
      this.tick += 1;
      if (++guard > 5_000_000) throw new Error("simulation tick limit reached");
    }
    // final record with pins at end
    const now = this.tick * BASE_NS;
    this.applyPins(now);
    this.processSpiSamples(now);
    this.record(this.tick);
    this.pushSnapshot(this.tick);
  }

  get durationNs() {
    return this.tick * BASE_NS;
  }

  get lastSnapshot() {
    return this.snapshots[this.snapshots.length - 1];
  }
}

export { hex, fifoLevel, cmdReady, readRegfile };
