/**
 * Ambient module declarations for CSS text imports and DSH peer-singleton packages.
 * Keep this file free of top-level import/export statements so TypeScript treats
 * every `declare module` block as a global ambient declaration.
 */

declare module '*.css' {
  const css: string
  export default css
}

declare module '@deepseek-ai/schemastery' {
  export interface Schema<T = unknown> {
    default(value: T): Schema<T>
    volatile(): Schema<T>
    min(value: number): Schema<T>
    max(value: number): Schema<T>
    step(value: number): Schema<T>
    description(text: string): Schema<T>
    role(name: string): Schema<T>
    (value: unknown): T
  }

  export interface SchemaLike {
    (value: unknown): unknown
  }

  export interface SchemasteryFactory {
    string(): Schema<string>
    number(): Schema<number>
    boolean(): Schema<boolean>
    const<T extends string | number | boolean>(value: T): Schema<T>
    union<T extends readonly SchemaLike[]>(
      schemas: T,
    ): Schema<T[number] extends Schema<infer U> ? U : never>
    object<T extends Record<string, SchemaLike>>(fields: T): Schema<{
      [K in keyof T]: T[K] extends Schema<infer U> ? U : never
    }>
  }

  const z: SchemasteryFactory
  export default z
}

declare module '@deepseek-ai/dsh-client-store' {
  export interface ObservableSnapshot<T> {
    subscribe(listener: () => void): () => void
    getSnapshot(): T
  }

  export function createSnapshotStore<T>(
    initial: T,
    options?: { readonly persist?: { readonly name: string } },
  ): ObservableSnapshot<T> & {
    set(next: T): void
    update(mutator: (draft: T) => void): void
  }
}
