import { Cursor } from "./src/Cursor";
import { Hotkey } from "./src/Hotkey";
import * as Native from "./src/Native";

import wm from "./src/WindowHelper";


async function main() {
  const args = Bun.argv.slice(2);

  if (args[0] === "find") {
    const arr = wm.findWindows(args[1] || "");
    arr.forEach(win => {
      const hwndHex = "0x" + Number(win.hwnd).toString(16).toUpperCase();
      console.log(
        `| ${hwndHex.padEnd(10)} | ${win.pid.toString().padEnd(6)} | ${win.processName.padEnd(18)} | ${win.title}`
      );
    });
    console.log(`\n✅ 查找完成。共找到 ${arr.length} 个匹配窗口。`);
    return;
  }

  // --- 处理 find 指令 ---
  if (args[0] && args[0] !== "watch" && args[0] in wm) {
    const action = args[0];
    let targetHandle = tryParseWindowHandle(args[1]);
    switch (action) {
      case "hide":
        if (args.some(a => a === "--force" || a === "-f")) {
          wm.forcehide(targetHandle);
          console.log(`💪 已强制隐藏窗口 0x${targetHandle.toString(16).toUpperCase()}`);
          break;
        }
        wm.hide(targetHandle);
        console.log(`✅ 已隐藏窗口 0x${targetHandle.toString(16).toUpperCase()}`);
        break;
      case "show":
        if (args.some(a => a === "--force" || a === "-f")) {
          wm.forceshow(targetHandle);
          console.log(`💪 已强制显示窗口 0x${targetHandle.toString(16).toUpperCase()}`);
          break;
        }
        wm.show(targetHandle);
        console.log(`✅ 已显示窗口 0x${targetHandle.toString(16).toUpperCase()}`);
        break;
      case "moveto": {
        const x = Number(args[2]) || 0;
        const y = Number(args[3]) || 0;
        const width = args[4] ? Number(args[4]) : undefined;
        const height = args[5] ? Number(args[5]) : undefined;
        wm.moveto(targetHandle, x, y, width, height);
        console.log(`✅ 已移动窗口 0x${targetHandle.toString(16).toUpperCase()} 到 (${x}, ${y})`);
        break;
      }
    }
    return;
  } else if (args[0] === "watch") {
    console.log(`👀 开始监听鼠标移动...`);
    const interval = args[1] ? Number(args[1]) : 100;
    Cursor.watch(({ x, y }) => console.log(`鼠标位置: (${x}, ${y})`), interval || 100);
    return;
  }

  // --- 处理核心功能逻辑 ---
  let hotkeyStr: string | undefined = undefined;
  let targetTitle: string | undefined = undefined;
  let targetHandle = 0;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--target" || args[i] === "-t") {
      targetTitle = args[i + 1];
      i++;
    } else if (args[i] === "--handle" || args[i] === "-h") {
      const handleStr = args[i + 1];
      if (!handleStr) {
        console.error("❌ 需要提供窗口句柄值");
        return;
      }
      // 解析 0x 开头或纯数字
      targetHandle = parseInt(handleStr, 16); // 简单起见，假设输入通常是 Hex，或者用户用 JS Number 格式
      if (isNaN(targetHandle)) targetHandle = Number(handleStr);
      i++;
    } else if (args[i] === "--hotkey" || args[i] === "-k") {
      hotkeyStr = args[i + 1];
      i++;
    }
  }

  if ((!targetTitle && !targetHandle) || !hotkeyStr) {
    console.log("用法:");
    console.log("  1. 查找窗口信息:");
    console.log("     bun boss-key.ts find <窗口名关键词>");
    console.log("  2. 启动老板键 (按标题):");
    console.log("     bun boss-key.ts -t \"窗口标题\" -k \"ctrl+f12\"");
    console.log("  3. 启动老板键 (按句柄):");
    console.log("     bun boss-key.ts -h 0x12345 -k \"ctrl+f12\"");
    return;
  }

  console.log(`[初始化]`);
  if (targetHandle) {
    console.log(`目标句柄: 0x${targetHandle.toString(16).toUpperCase()} (${targetHandle})`);
  } else {
    console.log(`目标窗口: "${targetTitle}"`);
  }
  console.log(`快捷键:   "${hotkeyStr}"`);

  // 1. 查找窗口 (仅用于验证)
  let hwnd: any = 0;
  if (targetHandle) {
    hwnd = targetHandle;
    const exists = Native.user32.symbols.IsWindowVisible(hwnd as any);
    if (!exists) console.warn(`⚠️  警告: 指定的句柄对应窗口当前不可见或不存在。`);
    else console.log(`✅ 句柄有效`);
  } else if (targetTitle) {
    const titleBuffer = Native.strToLPCWSTR(targetTitle);
    hwnd = Native.user32.symbols.FindWindowW(null, titleBuffer);
    if (hwnd === 0) console.warn(`⚠️  警告: 当前未找到标题为 "${targetTitle}" 的窗口。`);
    else console.log(`✅ 已找到窗口 (句柄: 0x${Number(hwnd).toString(16)})`);
  } else {
    console.error("❌ 未指定目标窗口");
    process.exit(1);
  }

  // 2. 创建热键实例
  let hotkey: Hotkey;
  try {
    hotkey = new Hotkey(hotkeyStr);
  } catch (e: any) {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  }

  // 3. 注册热键事件监听
  hotkey.addEventListener("hotkey", (e) => {
    // 如果是按名称模式，每次都需要重新查找，防止窗口重启句柄变化
    if (!targetHandle && targetTitle) {
      hwnd = Native.user32.symbols.FindWindowW(null, Native.strToLPCWSTR(targetTitle));
    }
    // 如果是按句柄模式，hwnd 保持不变 (如果窗口关闭了，操作将无效)

    if (hwnd === 0) {
      console.log(`❌ 未找到目标窗口`);
    } else {
      const isVisible = Native.user32.symbols.IsWindowVisible(hwnd);
      if (isVisible) {
        Native.user32.symbols.ShowWindow(hwnd, Native.SW_HIDE);
        console.log(`🙈 [${new Date().toLocaleTimeString()}] 隐藏窗口`);
      } else {
        Native.user32.symbols.ShowWindow(hwnd, Native.SW_SHOW);
        console.log(`👀 [${new Date().toLocaleTimeString()}] 显示窗口`);
      }
    }
  });

  // 4. 注册并开始监听
  if (!hotkey.register()) {
    console.error("❌ 注册热键失败！");
    process.exit(1);
  }
  console.log("✅ 热键注册成功！开始监听...");

  // 处理退出信号
  process.on("SIGINT", () => {
    hotkey.dispose();
    process.exit(0);
  });

  // 开始消息循环
  hotkey.listen();
}

// ==========================================
// 一些辅助函数
// ==========================================

function tryParseWindowHandle(handleStr: any): number {
  if (typeof handleStr !== "string" && typeof handleStr !== "number") {
    console.error("❌ 需要提供窗口句柄值");
    process.exit(1);
  }

  if (typeof handleStr === "number") return handleStr;

  try {
    let handle = parseInt(handleStr, 16);
    if (isNaN(handle)) handle = Number(handleStr);
    if (isNaN(handle)) throw new Error("Invalid handle format");
    if (handle <= 0) throw new Error("Invalid handle value");
    return handle;
  } catch (error) {
    console.error("❌ 窗口句柄格式错误");
    process.exit(1);
  }
}

main();