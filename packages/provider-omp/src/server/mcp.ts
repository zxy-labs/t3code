import { mcpServerVariableRecord } from "@t3tools/contracts";
import {
  MCP_TOOL_EXPOSURE_HEADER,
  type McpProviderSessionConfig,
} from "@t3tools/provider-core/server/mcpSession";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

const encode = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
const HEADER_ENV = "T3_OMP_MCP_AUTHORIZATION";

// OMP's explicit plugin directory contributes MCP entries without changing its profile or the project.
export const prepareOmpMcp = Effect.fn("OmpMcp.prepare")(function* (
  session: McpProviderSessionConfig,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-omp-mcp-" });
  const manifestDir = path.join(root, ".omp-plugin");
  yield* fs.makeDirectory(manifestDir);
  yield* fs.writeFileString(path.join(manifestDir, "plugin.json"), '{"name":"t3-code-session"}');

  const env: NodeJS.ProcessEnv = { [HEADER_ENV]: session.authorizationHeader };
  const envReferences = (values: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(values).map(([name, value]) => {
        const key = "T3_OMP_MCP_VALUE_" + Object.keys(env).length;
        env[key] = value;
        return [name, "${" + key + "}"];
      }),
    );
  const servers = Object.fromEntries(
    (session.tools?.servers ?? []).map(({ name, transport }) => [
      name,
      transport.type === "stdio"
        ? {
            type: "stdio",
            command: transport.command,
            args: transport.args,
            env: envReferences(mcpServerVariableRecord(transport.env)),
          }
        : {
            type: transport.type,
            url: transport.url,
            headers: envReferences(mcpServerVariableRecord(transport.headers)),
          },
    ]),
  );
  const config = yield* encode({
    mcpServers: {
      ...servers,
      "t3-code": {
        type: "http",
        url: session.endpoint,
        headers: {
          Authorization: "${" + HEADER_ENV + "}",
          [MCP_TOOL_EXPOSURE_HEADER]: "deferred-proxy",
        },
      },
    },
  });
  yield* fs.writeFileString(path.join(root, ".mcp.json"), config);
  return { args: ["--plugin-dir", root], env };
});
