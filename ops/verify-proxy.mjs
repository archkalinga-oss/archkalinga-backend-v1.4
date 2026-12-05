import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { GenericContainer, Wait } from 'testcontainers';

export async function startDeploymentProxy(network, start) {
  const edge = await start(
    new GenericContainer('nginx:stable-alpine')
      .withNetwork(network)
      .withNetworkAliases('edge')
      .withCopyFilesToContainer([
        {
          source: fileURLToPath(
            new URL('./fixtures/edge.conf', import.meta.url),
          ),
          target: '/etc/nginx/conf.d/default.conf',
        },
      ])
      .withWaitStrategy(
        Wait.forLogMessage('Configuration complete; ready for start up'),
      ),
  );
  const configuration = await readFile(
    new URL('./nginx/default.conf', import.meta.url),
    'utf8',
  );
  const proxy = await start(
    new GenericContainer('nginx:stable-alpine')
      .withNetwork(network)
      .withNetworkAliases('proxy')
      .withExposedPorts(80)
      .withCopyContentToContainer([
        {
          // Testcontainers allocates fresh addresses; trust only the fixture edge.
          content: configuration.replaceAll(
            '172.30.14.1',
            edge.getIpAddress(network.getName()),
          ),
          target: '/etc/nginx/conf.d/default.conf',
        },
      ])
      .withWaitStrategy(
        Wait.forLogMessage('Configuration complete; ready for start up'),
      ),
  );
  return proxy;
}

export async function verifyProxyThrottling(image, network, start) {
  async function client() {
    return start(
      new GenericContainer(image)
        .withNetwork(network)
        .withCommand([
          'node',
          '-e',
          "console.log('CLIENT_READY');setInterval(()=>{},1000)",
        ])
        .withWaitStrategy(Wait.forLogMessage('CLIENT_READY')),
    );
  }
  const first = await client();
  const second = await client();
  const result = await first.exec([
    'node',
    '--input-type=module',
    '-e',
    `
    import assert from 'node:assert/strict';
    async function login(host, spoof) {
      const response = await fetch('http://' + host + '/identity/sessions/login', {
        method: 'POST', signal: AbortSignal.timeout(5000),
        headers: {'Content-Type':'application/json', 'X-Forwarded-For':spoof,
          'X-Forwarded-Host':'forged.invalid', 'X-Forwarded-Proto':'https'}, body:'{}'
      });
      await response.arrayBuffer();
      return response.status;
    }
    for(let attempt=0;attempt<20;attempt++)
      assert.equal(await login('edge', '198.51.100.' + (attempt+1)),400);
    assert.equal(await login('edge','203.0.113.200'),429);
    assert.equal(await login('proxy','203.0.113.201'),429);
    assert.equal(await login('api:7014','203.0.113.202'),429);
  `,
  ]);
  assert.equal(result.exitCode, 0, result.output);
  const independent = await second.exec([
    'node',
    '--input-type=module',
    '-e',
    `
    import assert from 'node:assert/strict';
    const response = await fetch('http://edge/identity/sessions/login', {
      method:'POST', signal:AbortSignal.timeout(5000),
      headers:{'Content-Type':'application/json','X-Forwarded-For':'203.0.113.200'},body:'{}'
    });
    assert.equal(response.status,400);
    await response.arrayBuffer();
  `,
  ]);
  assert.equal(independent.exitCode, 0, independent.output);
}
