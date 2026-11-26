// Bundles src/main.ts into main.js, the file Obsidian loads. Not minified: the release can be read.
import esbuild from 'esbuild';

await esbuild.build({
	entryPoints: ['src/main.ts'],
	bundle: true,
	external: ['obsidian'],
	format: 'cjs',
	target: 'es2021',
	treeShaking: true,
	legalComments: 'none',
	outfile: 'main.js',
	logLevel: 'info',
});
