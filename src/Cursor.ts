import { user32 } from "./Native";
import { ptr } from "bun:ffi";

// ==========================================
// 4. 功能逻辑
// ==========================================
export class Cursor extends EventTarget {
  private _buffer: Uint32Array = new Uint32Array(2);
  private _pos: { x: number; y: number; } = Object.create(null);
  private _posBuf: { x: number; y: number; } = Object.create(null);
  private _intervalId: any = null;
  constructor() {
    super();
    this.update();
  }

  public update() {
    if (user32.symbols.GetCursorPos(ptr(this._buffer))) {
      this._posBuf.x = this._buffer[0] || 0;
      this._posBuf.y = this._buffer[1] || 0;

      if (this._pos.x !== this._posBuf.x || this._pos.y !== this._posBuf.y) {
        this._pos.x = this._posBuf.x;
        this._pos.y = this._posBuf.y;
        this.dispatchEvent(new CustomEvent("move", { detail: this }));
      }
    }
  }

  public get position() {
    return this._pos;
  }

  public auto(interval: number = 100) {
    if (this._intervalId) clearInterval(this._intervalId);
    this._intervalId = setInterval(this.update.bind(this), interval);
  }

  public stop() {
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  public static watch(onmove: (position: { x: number; y: number }) => void, interval: number = 100) {
    const cursor = new Cursor();
    cursor.addEventListener("move", () => onmove(cursor.position));
    cursor.auto(interval);
    return cursor;
  }
}
