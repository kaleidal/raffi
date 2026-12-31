import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	accountId: 'ab780d52c6d4df0c826897411f1558e0',
	worker: {
		name: 'raffi-web',
		compatibilityDate: '2026-05-10',
		compatibilityFlags: ['nodejs_als'],
		env: {
			ASSETS: bindings.assets()
		},
		domains: ['web.raffi.al'],
		observability: { enabled: true }
	}
});
