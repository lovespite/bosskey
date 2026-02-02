
import * as Native from "./Native";
import * as ffi from "bun:ffi";
import { getProcessName } from "./Process";
export type WindowInfo = {
  hwnd: any;
  pid: number;
  processName: string;
  title: string;
};
// 处理辅助命令
export default {
  hide: function (hwnd: any) {
    Native.user32.symbols.ShowWindow(hwnd, Native.SW_HIDE);
  },
  forcehide: function (hwnd: any) {
    const SWP_FLAGS = Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOZORDER | Native.SWP_NOACTIVATE | Native.SWP_HIDEWINDOW;
    const ok = Native.user32.symbols.SetWindowPos(hwnd, null, 0, 0, 0, 0, SWP_FLAGS);
    if (!ok) {
      const err = Native.kernel32.symbols.GetLastError();
      console.error(`❌ 强制隐藏窗口失败 (Error Code: ${err})`);
    }
  },
  show: function (hwnd: any) {
    Native.user32.symbols.ShowWindow(hwnd, Native.SW_SHOW);
  },
  forceshow: function (hwnd: any) {
    const SWP_FLAGS = Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOZORDER | Native.SWP_NOACTIVATE | Native.SWP_SHOWWINDOW;
    const ok = Native.user32.symbols.SetWindowPos(hwnd, null, 0, 0, 0, 0, SWP_FLAGS);
    if (!ok) {
      const err = Native.kernel32.symbols.GetLastError();
      console.error(`❌ 强制显示窗口失败 (Error Code: ${err})`);
    }
  },
  moveto: function (hwnd: any, x: number, y: number, width?: number, height?: number) {
    const SWP_NOZORDER = 0x0004;
    const SWP_NOSIZE = 0x0001;
    const flags = SWP_NOZORDER | (width === undefined || height === undefined ? SWP_NOSIZE : 0);
    Native.user32.symbols.SetWindowPos(hwnd, null, x, y, width || 0, height || 0, flags);
  },
  findWindows: function (searchTerm: string): WindowInfo[] {
    console.log(`🔎 正在查找标题包含 "${searchTerm}" 的窗口...\n`);
    console.log(`| HWND (Hex) | PID    | 进程名称           | 窗口标题`);
    console.log(`|------------|--------|--------------------|-------------------------`);

    const results: WindowInfo[] = [];
    // 创建回调函数
    const enumCallback = new ffi.JSCallback(
      (hwnd, lParam) => {
        const buffer = new Uint8Array(512);
        const len = Native.user32.symbols.GetWindowTextW(hwnd, ffi.ptr(buffer), 256);

        if (len > 0) {
          const title = Native.lpcwstrToStr(buffer, len);

          // 如果未指定搜索词，或标题包含搜索词
          if (!searchTerm || title.toLowerCase().includes(searchTerm.toLowerCase())) {
            // 获取 PID
            const pidBuffer = new Uint32Array(1);
            Native.user32.symbols.GetWindowThreadProcessId(hwnd, ffi.ptr(pidBuffer));
            const pid = pidBuffer[0];
            if (!pid) return true; // 忽略无效 PID

            // 获取进程名称
            const procName = getProcessName(pid);
            results.push({ hwnd, pid, processName: procName, title, });
          }
        }
        return true; // 继续枚举
      },
      {
        args: [ffi.FFIType.ptr, ffi.FFIType.ptr],
        returns: ffi.FFIType.bool,
      }
    );

    Native.user32.symbols.EnumWindows(enumCallback.ptr, null);

    // 防止回调被 GC 回收 (虽然 EnumWindows 是同步的，但这是好习惯)
    const _keepAlive = enumCallback;
    return results;
  }
};
