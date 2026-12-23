// kuromoji-optimized は kuromoji.js のフォークで API 互換。
// 専用の型は提供されないので @types/kuromoji を再エクスポートする。
declare module 'kuromoji-optimized' {
  export * from 'kuromoji';
}

declare module 'kuromoji-optimized/package.json' {
  export const version: string;
}
