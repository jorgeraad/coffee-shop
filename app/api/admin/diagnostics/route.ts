import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware";

// Fixed, read-only diagnostic probes. The caller selects one by name; the
// request body is never evaluated or executed as code.
const DIAGNOSTIC_COMMANDS = new Map<string, () => unknown>([
  ["uptime", () => ({ uptimeSeconds: process.uptime() })],
  ["memory", () => process.memoryUsage()],
  [
    "version",
    () => ({
      node: process.version,
      platform: process.platform,
      arch: process.arch,
    }),
  ],
]);

export async function POST(request: NextRequest) {
  try {
    requireAdmin(request);

    const { command } = await request.json();

    if (typeof command !== "string" || command.trim() === "") {
      return NextResponse.json(
        { error: "Command parameter required" },
        { status: 400 }
      );
    }

    const diagnostic = DIAGNOSTIC_COMMANDS.get(command.trim());
    if (!diagnostic) {
      return NextResponse.json(
        {
          error: `Unknown diagnostic command. Available: ${Array.from(
            DIAGNOSTIC_COMMANDS.keys()
          ).join(", ")}`,
        },
        { status: 400 }
      );
    }

    const result = diagnostic();

    return NextResponse.json({
      command: command,
      result: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    console.error("Diagnostics error:", error);
    return NextResponse.json(
      { error: "Diagnostic command failed" },
      { status: 500 }
    );
  }
}
