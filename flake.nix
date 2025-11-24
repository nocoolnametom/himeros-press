{
  description = "HimerosPress - EPUB story collection manager";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};
      in
      {
        devShells.default = pkgs.mkShell {
          name = "himeros-press-dev";

          buildInputs = with pkgs; [
            # Core development tools
            deno

            # Required command-line tools for himeros-press
            pandoc
            imagemagick
            jq
            yq-go  # yq (Go implementation)

            # Additional development utilities
            git

            # Optional but useful
            nodejs  # For litero-next npm package if needed
          ];

          shellHook = ''
            echo "🚀 HimerosPress Development Environment"
            echo ""
            echo "Available tools:"
            echo "  deno version: $(deno --version | head -n1)"
            echo "  pandoc version: $(pandoc --version | head -n1)"
            echo "  imagemagick version: $(magick --version | head -n1)"
            echo "  jq version: $(jq --version)"
            echo "  yq version: $(yq --version)"
            echo ""
            echo "Quick start:"
            echo "  deno task dev          - Run himeros-press in dev mode"
            echo "  deno task test         - Run tests"
            echo "  deno task test:watch   - Run tests in watch mode"
            echo "  deno task check        - Type check"
            echo "  deno task lint         - Lint code"
            echo "  deno task fmt          - Format code"
            echo ""
            echo "Verify all dependencies:"
            echo "  deno task dev check"
            echo ""
          '';

          # Set environment variables if needed
          DENO_DIR = "./.deno_cache";
        };

        # Optional: Package himeros-press as a Nix package
        packages.default = pkgs.stdenv.mkDerivation {
          pname = "himeros-press";
          version = "0.1.0";
          src = ./.;

          buildInputs = with pkgs; [ deno ];

          buildPhase = ''
            export DENO_DIR="$TMPDIR/deno"
            deno compile \
              --allow-read \
              --allow-write \
              --allow-env \
              --allow-run \
              --output=himeros-press \
              src/main.ts
          '';

          installPhase = ''
            mkdir -p $out/bin
            cp himeros-press $out/bin/
          '';

          meta = with pkgs.lib; {
            description = "EPUB story collection manager";
            homepage = "https://github.com/nocoolnametom/himeros-press";
            license = licenses.mit;
            platforms = platforms.unix;
          };
        };
      }
    );
}
