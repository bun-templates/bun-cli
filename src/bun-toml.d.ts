// bun-types 1.3.14 does not yet declare Bun.TOML.stringify, which shipped in
// Bun 1.3. This merges the missing declaration into the "bun" module types.
declare module "bun" {
  namespace TOML {
    export function stringify(value: object): string;
  }
}
