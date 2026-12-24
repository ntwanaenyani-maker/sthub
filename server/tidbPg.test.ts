import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPgPoolOptions, mapUserRow, resolveTiDbPgConfig } from './tidbPg.ts';

test('resolveTiDbPgConfig supports connection string and individual env vars', () => {
  const empty = resolveTiDbPgConfig({});
  assert.equal(empty.configured, false);
  assert.equal(empty.database, 'postgres');
  assert.equal(empty.port, 5432);

  const fromUrl = resolveTiDbPgConfig({
    TIDB_DATABASE_URL: 'postgresql://user:pass@example.tidbcloud.com:5432/postgres',
  });
  assert.equal(fromUrl.configured, true);
  assert.equal(fromUrl.connectionString, 'postgresql://user:pass@example.tidbcloud.com:5432/postgres');

  const fromFields = resolveTiDbPgConfig({
    TIDB_PG_HOST: 'host.example.com',
    TIDB_PG_PORT: '5432',
    TIDB_PG_USER: 'demo.postgres',
    TIDB_PG_PASSWORD: 'secret-value',
    TIDB_PG_DATABASE: 'postgres',
  });
  assert.equal(fromFields.configured, true);
  assert.equal(fromFields.host, 'host.example.com');
  assert.equal(fromFields.user, 'demo.postgres');
});

test('buildPgPoolOptions enforces verified TLS by default and strips missing sslrootcert', () => {
  const cfg = resolveTiDbPgConfig({
    TIDB_PG_HOST: 'host.example.com',
    TIDB_PG_USER: 'demo.postgres',
    TIDB_PG_PASSWORD: 'secret-value',
  });
  const opts = buildPgPoolOptions(cfg);
  assert.deepEqual(opts.ssl, { rejectUnauthorized: true });
  assert.equal(opts.port, 5432);
  assert.equal(opts.database, 'postgres');

  const urlCfg = resolveTiDbPgConfig({
    TIDB_DATABASE_URL:
      'postgresql://user:pass@example.tidbcloud.com:5432/postgres?sslmode=verify-full&sslrootcert=./does-not-exist-ca.pem',
  });
  const urlOpts = buildPgPoolOptions(urlCfg);
  assert.deepEqual(urlOpts.ssl, { rejectUnauthorized: true });
  assert.equal(urlOpts.connectionString?.includes('sslrootcert'), false);
  assert.equal(urlOpts.connectionString?.includes('sslmode'), false);
});

test('mapUserRow normalizes identifiers and falls back safely for unknown role/region', () => {
  const mapped = mapUserRow({
    uid: 'u-1',
    username: 'Alice.Smith',
    display_name: 'Alice Smith',
    email: 'ALICE@example.com',
    password_hash: 'salt:hash',
    role: 'invalid_role',
    region: 'Unknown',
    status: 'disabled',
    created_at: new Date('2026-12-23T12:00:00.000Z'),
  });
  assert.equal(mapped.username, 'alice.smith');
  assert.equal(mapped.email, 'alice@example.com');
  assert.equal(mapped.role, 'learner');
  assert.equal(mapped.region, 'Gauteng North');
  assert.equal(mapped.status, 'disabled');
  assert.equal(mapped.createdAt, '2026-12-23T12:00:00.000Z');
});
