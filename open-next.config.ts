// OpenNext Cloudflare configuration for deploying this Next.js App Router app to Cloudflare Workers.
// Run `npx @opennextjs/cloudflare build` after installing `@opennextjs/cloudflare` for production deployment.
const openNextConfig = {
  default: {
    override: {
      wrapper: 'cloudflare-node',
      converter: 'edge',
      proxyExternalRequest: 'fetch',
      incrementalCache: 'dummy',
      tagCache: 'dummy',
      queue: 'dummy',
    },
  },
};

export default openNextConfig;
