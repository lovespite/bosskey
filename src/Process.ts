import { ptr } from "bun:ffi";
import { kernel32 } from "./Native";
import { lpcwstrToStr, PROCESS_QUERY_INFORMATION, PROCESS_VM_READ, psapi } from "./Native";


// 获取进程名称
export function getProcessName(pid: number): string {
  const hProcess = kernel32.symbols.OpenProcess(
    PROCESS_QUERY_INFORMATION | PROCESS_VM_READ,
    false,
    pid
  );

  if (!hProcess) return "Unknown";

  const buffer = new Uint8Array(512); // MAX_PATH approx
  const len = psapi.symbols.GetModuleBaseNameW(hProcess, null, ptr(buffer), 256);

  kernel32.symbols.CloseHandle(hProcess);

  if (len > 0) {
    return lpcwstrToStr(buffer, len);
  }
  return "Unknown";
}