import { ProviderDriverKind } from "@t3tools/contracts";
import { defineProviderClient } from "@t3tools/provider-core/client";

import { OmpSettings } from "./settings.ts";

export const ompClient = defineProviderClient({
  driverKind: ProviderDriverKind.make("omp"),
  label: "OMP",
  settingsSchema: OmpSettings,
  icon: {
    viewBox: "0 0 24 24",
    fill: { light: "#0F0F0F", dark: "#F5F5F5" },
    paths: [
      { d: "M12 2 22 12 12 22 2 12Zm0 5-5 5 5 5 5-5Z", fillRule: "evenodd" },
      { d: "M12 9.5 14.5 12 12 14.5 9.5 12Z" },
    ],
  },
});
