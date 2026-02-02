import { dlopen, FFIType } from "bun:ffi";

// ==========================================
// 1. Windows API 定义
// ==========================================

// --- User32.dll ---
export const user32 = dlopen("user32.dll", {
  FindWindowW: {
    args: [FFIType.ptr, FFIType.ptr],
    returns: FFIType.ptr,
  },
  RegisterHotKey: {
    args: [FFIType.ptr, FFIType.i32, FFIType.u32, FFIType.u32],
    returns: FFIType.bool,
  },
  UnregisterHotKey: {
    args: [FFIType.ptr, FFIType.i32],
    returns: FFIType.bool,
  },
  GetMessageW: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.u32, FFIType.u32],
    returns: FFIType.i32,
  },
  ShowWindow: {
    args: [FFIType.ptr, FFIType.i32],
    returns: FFIType.bool,
  },
  IsWindowVisible: {
    args: [FFIType.ptr],
    returns: FFIType.bool,
  },
  // [新增] 枚举所有窗口
  EnumWindows: {
    args: [FFIType.ptr, FFIType.ptr],
    returns: FFIType.bool,
  },
  // [新增] 获取窗口标题
  GetWindowTextW: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.i32],
    returns: FFIType.i32,
  },
  // [新增] 获取窗口所属的进程/线程ID
  GetWindowThreadProcessId: {
    args: [FFIType.ptr, FFIType.ptr],
    returns: FFIType.u32,
  },
  SetWindowPos: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.i32, FFIType.i32, FFIType.i32, FFIType.i32, FFIType.u32],
    returns: FFIType.bool,
  },
  GetCursorPos: {
    args: [FFIType.ptr],
    returns: FFIType.bool,
  },
});

// --- Kernel32.dll (进程操作) ---
export const kernel32 = dlopen("kernel32.dll", {
  // 打开进程句柄
  OpenProcess: {
    args: [FFIType.u32, FFIType.bool, FFIType.u32],
    returns: FFIType.ptr,
  },
  // 关闭句柄
  CloseHandle: {
    args: [FFIType.ptr],
    returns: FFIType.bool,
  },
  GetLastError: {
    args: [],
    returns: FFIType.u32
  },
});

// --- Psapi.dll (进程信息) ---
// 注意：在某些旧系统或特定配置下，可能需要从 kernel32 调用 K32GetModuleBaseNameW
// 但 Psapi 是标准位置
export const psapi = dlopen("psapi.dll", {
  GetModuleBaseNameW: {
    args: [FFIType.ptr, FFIType.ptr, FFIType.ptr, FFIType.u32],
    returns: FFIType.u32,
  }
});

// ==========================================
// 2. 常量定义
// ==========================================
export const SW_HIDE = 0;
export const SW_SHOW = 5;
export const WM_HOTKEY = 0x0312;

export const MOD_ALT = 0x0001;
export const MOD_CONTROL = 0x0002;
export const MOD_SHIFT = 0x0004;
export const MOD_WIN = 0x0008;
export const MOD_NOREPEAT = 0x4000;

export const PROCESS_QUERY_INFORMATION = 0x0400;
export const PROCESS_VM_READ = 0x0010;

export const SWP_NOMOVE = 0x0002;
export const SWP_NOSIZE = 0x0001;
export const SWP_NOZORDER = 0x0004;
export const SWP_SHOWWINDOW = 0x0040;
export const SWP_HIDEWINDOW = 0x0080;
export const SWP_NOACTIVATE = 0x0010;

// ==========================================
// 3. 辅助函数
// ==========================================

export function strToLPCWSTR(str: string): Uint8Array {
  const buffer = new Uint16Array(str.length + 1);
  for (let i = 0; i < str.length; i++) {
    buffer[i] = str.charCodeAt(i);
  }
  buffer[str.length] = 0;
  return new Uint8Array(buffer.buffer);
}

// 从 Buffer 读取 UTF-16LE 字符串
export function lpcwstrToStr(buffer: Uint8Array, len: number): string {
  const u16 = new Uint16Array(buffer.buffer, 0, len);
  return String.fromCharCode(...u16);
}
