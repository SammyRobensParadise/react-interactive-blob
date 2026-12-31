import { readFileSync } from 'node:fs'
import resolve from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'
import typescript from '@rollup/plugin-typescript'
import terser from '@rollup/plugin-terser'
import peerDepsExternal from 'rollup-plugin-peer-deps-external'
import { dts } from 'rollup-plugin-dts'

const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default [
  {
    input: 'src/target/index.ts',
    output: [
      { file: packageJson.main, format: 'cjs', sourcemap: true },
      { file: packageJson.module, format: 'esm', sourcemap: true }
    ],
    plugins: [
      peerDepsExternal(),
      resolve(),
      commonjs(),
      typescript({
        tsconfig: './tsconfig.json',
        include: ['src/**/*.ts', 'src/**/*.tsx']
      }),
      terser()
    ],
    external: ['react', 'react-dom', 'react/jsx-runtime']
  },
  {
    input: 'src/target/index.ts',
    output: [{ file: packageJson.types, format: 'esm' }],
    plugins: [dts()]
  }
]
