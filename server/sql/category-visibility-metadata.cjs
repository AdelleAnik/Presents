const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');

const categoryFunction = { schema: 'public', name: 'change_present_category' };

function categoryVisibilityMetadata(exported, sourceName, direction) {
  assert.ok(['up', 'down'].includes(direction), 'Direction must be up or down');
  const { metadata, resource_version } = structuredClone(exported);
  assert.ok(Number.isInteger(resource_version), 'Export metadata with its resource version');
  const source = metadata.sources.find(source => source.name === sourceName && source.kind === 'postgres');
  assert.ok(source, 'Expected a PostgreSQL source');
  const presents = source.tables.find(({ table }) => table.schema === 'public' && table.name === 'presents');
  const permission = presents?.update_permissions?.find(entry => entry.role === 'user')?.permission;
  assert.ok(Array.isArray(permission?.columns), 'Expected explicit user UPDATE columns on presents');
  assert.ok(!permission.set || !Object.hasOwn(permission.set, 'category_hidden'), 'Unexpected category_hidden preset');
  assert.ok(!permission.columns.includes('owner_id'), 'Review direct owner transfers before changing metadata');
  for (const entry of presents?.insert_permissions ?? []) {
    assert.ok(Array.isArray(entry.permission.columns) && !entry.permission.columns.includes('category_hidden')
      && !Object.hasOwn(entry.permission.set ?? {}, 'category_hidden'), 'Unexpected direct category_hidden INSERT access');
  }

  const functions = source.functions ??= [];
  const tracked = functions.findIndex(entry =>
    entry.function.schema === categoryFunction.schema && entry.function.name === categoryFunction.name);
  if (direction === 'up') {
    assert.equal(tracked, -1, 'Category mutation is already tracked');
    assert.ok(permission.columns.includes('category_hidden'), 'Expected legacy user UPDATE permission');
    permission.columns = permission.columns.filter(column => column !== 'category_hidden');
    functions.push({
      function: categoryFunction,
      configuration: { exposed_as: 'mutation', session_argument: 'hasura_session' },
      permissions: [{ role: 'user' }],
    });
  } else {
    assert.ok(tracked >= 0 && !permission.columns.includes('category_hidden'), 'Expected atomic category metadata');
    functions.splice(tracked, 1);
    permission.columns.push('category_hidden');
  }
  return { type: 'replace_metadata', resource_version, args: { metadata, allow_inconsistent_metadata: false } };
}

if (require.main === module) {
  const [direction, source, input, output] = process.argv.slice(2);
  assert.ok(output, 'Usage: node category-visibility-metadata.cjs up|down SOURCE EXPORT_JSON OUTPUT_JSON');
  const exported = JSON.parse(readFileSync(input, 'utf8'));
  const payload = categoryVisibilityMetadata(exported, source, direction);
  // Metadata can contain secrets. Write to the chosen private directory and
  // refuse to overwrite an existing file.
  writeFileSync(output, JSON.stringify(payload, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
}

module.exports = { categoryVisibilityMetadata };
