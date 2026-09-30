# Backend standards — Nest

Worked examples for the rules summarised in `CLAUDE.md` under *Code standards → Nest*.

## Module layout

One module per domain, split across the three layers:

```
apps/api/src/modules/products/
  products.module.ts
  products.controller.ts      <- HTTP shape only
  products.service.ts         <- orchestration and state transitions
  products.repository.ts      <- every Prisma query
  dto/
    create-product.dto.ts
    update-product.dto.ts
```

A service must never import `PrismaService` directly. If it needs data, it calls the repository.

## Controllers are HTTP in / HTTP out

A controller knows the route, the DTO, and the status code. It does not know SQL, and it does not
know the business rules.

```ts
// BAD — the controller queries the database and encodes a rule
@Get(':id')
async findOne(@Param('id') id: string) {
  const product = await this.prisma.product.findUnique({
    where: { id: Number(id) },
  });
  if (!product || !product.published) throw new NotFoundException();
  return product;
}

// GOOD — controller knows only HTTP
@Get(':id')
findOne(@Param('id', ParseUUIDPipe) id: string) {
  return this.productsService.findPublicById(id);
}
```

Note the `ParseUUIDPipe`: validation belongs at the edge, and it means the service can trust its
input instead of re-checking it.

## Services hold the rules

The service is the only place a rule lives. Today that is the publish transition and stock
changes; it is thin by design, and it stays because it is where the next rule will land.

```ts
async findPublicById(id: string): Promise<Product> {
  const product = await this.productsRepository.findPublishedById(id);
  if (!product) throw new NotFoundException(`Product ${id} not found`);
  return product;
}
```

## Repositories hold the queries

Data access, and nothing else. No decisions, no branching on business meaning.

```ts
findPublishedById(id: string): Promise<Product | null> {
  return this.prisma.product.findFirst({ where: { id, published: true } });
}
```

## DTOs are the contract

Every input is validated before anything else runs.

```ts
export class CreateProductDto {
  @IsString()
  @Length(2, 120)
  name!: string;

  @IsOptional()
  @IsUrl()
  photoUrl?: string;

  @IsInt()
  @Min(0)
  quantity!: number;
}
```

Never hand-roll `if (!body.name)` checks in a handler — that duplicates the DTO, drifts from it,
and produces a worse error message.

## Configuration and injection

- Read config through `ConfigService`, never `process.env` inside a service.
- Inject dependencies through the constructor. Never `new SomeService()` — that bypasses the
  container and makes the dependency untestable.
