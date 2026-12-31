.PHONY: dev build test typecheck clean format deploy

dev:
	pnpm dev --turbo

build:
	pnpm build

test:
	node --experimental-strip-types --test tests/*.test.mjs

typecheck:
	tsc --noEmit

clean:
	rm -rf .next

format:
	pnpm lint

deploy:
	ssh penultimate-guitar
