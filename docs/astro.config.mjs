import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

export default defineConfig({
  integrations: [
    starlight({
      title: "Cryply",
      description: "Modern Discord crypto tipping bot documentation",
      social: {
        github: "https://github.com/nonvegbia2024-afk/Cryply",
      },
      sidebar: [
        { label: "Home", link: "/" },
        { label: "Getting Started", link: "/getting-started" },
        { label: "Commands", link: "/commands" },
        { label: "Supported Chains", link: "/chains" },
        { label: "Deployment", link: "/deployment" },
        { label: "API Reference", link: "/api-reference" },
        { label: "Security", link: "/security" },
      ],
      customCss: [],
    }),
  ],
});
