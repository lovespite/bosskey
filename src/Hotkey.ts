import { ptr } from "bun:ffi";
import * as Native from "./Native";

// ==========================================
// 按键映射表
// ==========================================
const keyMap: Record<string, number> = {
  esc: 0x1b,
  tab: 0x09,
  enter: 0x0d,
  space: 0x20,
  backspace: 0x08,
  delete: 0x2e,
  insert: 0x2d,
  home: 0x24,
  end: 0x23,
  pageup: 0x21,
  pagedown: 0x22,
  f1: 0x70,
  f2: 0x71,
  f3: 0x72,
  f4: 0x73,
  f5: 0x74,
  f6: 0x75,
  f7: 0x76,
  f8: 0x77,
  f9: 0x78,
  f10: 0x79,
  f11: 0x7a,
  f12: 0x7b,
};

// 添加字母键 a-z
for (let i = 0; i < 26; i++) {
  keyMap[String.fromCharCode(97 + i)] = 0x41 + i;
}
// 添加数字键 0-9
for (let i = 0; i < 10; i++) {
  keyMap[i.toString()] = 0x30 + i;
}

// ==========================================
// HotkeyEvent 自定义事件
// ==========================================
export class HotkeyEvent extends Event {
  readonly hotkeyId: number;
  readonly hotkeyStr: string;

  constructor(hotkeyId: number, hotkeyStr: string) {
    super("hotkey");
    this.hotkeyId = hotkeyId;
    this.hotkeyStr = hotkeyStr;
  }
}

// ==========================================
// Hotkey 类
// ==========================================
export class Hotkey extends EventTarget {
  private hotkeyId: number;
  private hotkeyStr: string;
  private modifiers: number;
  private vkCode: number;
  private registered: boolean = false;
  private running: boolean = false;
  private msgBuffer: Uint8Array;
  private msgPtr: ReturnType<typeof ptr>;

  private static nextId: number = 1;

  constructor(hotkeyStr: string) {
    super();
    this.hotkeyId = Hotkey.nextId++;
    this.hotkeyStr = hotkeyStr;
    const { modifiers, vkCode } = this.parseHotkey(hotkeyStr);
    this.modifiers = modifiers;
    this.vkCode = vkCode;
    this.msgBuffer = new Uint8Array(64);
    this.msgPtr = ptr(this.msgBuffer);
  }

  /**
   * 解析热键字符串，返回修饰符和虚拟键码
   */
  private parseHotkey(hotkeyStr: string): { modifiers: number; vkCode: number } {
    const parts = hotkeyStr
      .toLowerCase()
      .split("+")
      .map((p) => p.trim());
    let modifiers = Native.MOD_NOREPEAT;
    let vkCode = 0;

    for (const part of parts) {
      if (part === "ctrl" || part === "control") modifiers |= Native.MOD_CONTROL;
      else if (part === "shift") modifiers |= Native.MOD_SHIFT;
      else if (part === "alt") modifiers |= Native.MOD_ALT;
      else if (part === "win" || part === "cmd") modifiers |= Native.MOD_WIN;
      else {
        if (keyMap[part]) vkCode = keyMap[part];
        else if (part.length === 1) vkCode = part.toUpperCase().charCodeAt(0);
        else {
          throw new Error(`无法识别的按键: ${part}`);
        }
      }
    }

    if (vkCode === 0) {
      throw new Error("未指定有效的主按键");
    }

    return { modifiers, vkCode };
  }

  /**
   * 注册热键
   */
  register(): boolean {
    if (this.registered) {
      return true;
    }

    const success = Native.user32.symbols.RegisterHotKey(
      null,
      this.hotkeyId,
      this.modifiers,
      this.vkCode
    );

    if (success) {
      this.registered = true;
    }

    return success;
  }

  /**
   * 注销热键
   */
  unregister(): boolean {
    if (!this.registered) {
      return true;
    }

    const success = Native.user32.symbols.UnregisterHotKey(null, this.hotkeyId);

    if (success) {
      this.registered = false;
    }

    return success;
  }

  /**
   * 开始监听热键事件（阻塞式消息循环）
   */
  listen(): void {
    if (!this.registered) {
      if (!this.register()) {
        throw new Error("热键注册失败");
      }
    }

    this.running = true;

    while (this.running) {
      const result = Native.user32.symbols.GetMessageW(this.msgPtr, null, 0, 0);

      if (result > 0) {
        const view = new DataView(this.msgBuffer.buffer);
        const message = view.getUint32(8, true);
        const wParam = Number(view.getBigUint64(16, true));

        if (message === Native.WM_HOTKEY && wParam === this.hotkeyId) {
          const event = new HotkeyEvent(this.hotkeyId, this.hotkeyStr);
          this.dispatchEvent(event);
        }
      } else {
        break;
      }
    }
  }

  /**
   * 停止监听
   */
  stop(): void {
    this.running = false;
  }

  /**
   * 获取热键 ID
   */
  getId(): number {
    return this.hotkeyId;
  }

  /**
   * 获取热键字符串
   */
  getHotkeyStr(): string {
    return this.hotkeyStr;
  }

  /**
   * 检查热键是否已注册
   */
  isRegistered(): boolean {
    return this.registered;
  }

  /**
   * 销毁热键，释放资源
   */
  dispose(): void {
    this.stop();
    this.unregister();
  }
}
