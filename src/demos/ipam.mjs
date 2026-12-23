const pool = '10.64.32.0/21';
const growthPercent = 25;
const peaks = { 10: 80, 20: 72, 30: 150, 40: 360, 50: 80, 60: 180 };

function parseAddress(address) {
  const octets = address.split('.');
  if (octets.length !== 4 || octets.some(o => !/^\d{1,3}$/.test(o) || Number(o) > 255)) {
    throw new Error('请输入有效的 IPv4 地址。');
  }
  return octets.reduce((value, octet) => value * 256 + Number(octet), 0);
}

function formatAddress(address) {
  return [24, 16, 8, 0].map(shift => (address >>> shift) & 255).join('.');
}

export function plan(cidr, demand, growth) {
  const [address, prefixText, extra] = cidr.split('/');
  if (!/^\d{1,2}$/.test(prefixText || '') || Number(prefixText) > 32 || extra !== undefined) {
    throw new Error('请输入有效的 IPv4 CIDR。');
  }
  if (!Number.isSafeInteger(growth) || growth < 0) throw new Error('增长余量必须是非负整数。');
  const base = parseAddress(address);
  const capacity = 2 ** (32 - Number(prefixText));
  if (base % capacity !== 0) throw new Error('站点块须从网络地址开始。');

  const requests = Object.entries(demand).map(([id, peak]) => {
    const vlan = Number(id);
    if (!Number.isInteger(vlan) || vlan < 1 || vlan > 4094 || String(vlan) !== id
        || !Number.isSafeInteger(peak) || peak < 1) throw new Error('VLAN 或峰值无效。');
    // 计入增长、一个网关、网络地址和广播地址。
    const hosts = Math.ceil(peak * (100 + growth) / 100) + 1;
    const size = 2 ** Math.ceil(Math.log2(hosts + 2));
    return { vlan, hosts, size };
  }).sort((a, b) => b.size - a.size || a.vlan - b.vlan);
  if (!requests.length) throw new Error('请至少填写一个 VLAN。');

  let used = 0;
  const rows = requests.map(({ vlan, hosts, size }) => {
    if (used + size > capacity) throw new Error('站点块容量不足，请调整峰值或扩大地址池。');
    const subnet = formatAddress(base + used) + '/' + (32 - Math.log2(size));
    used += size;
    return { vlan, subnet, hosts, available: size - 2 };
  });
  return { rows, used, remaining: capacity - used };
}

if (typeof document !== 'undefined') {
  try {
    const { rows, used, remaining } = plan(pool, peaks, growthPercent);
    document.querySelector('#stats').textContent =
      '已分配 ' + used.toLocaleString('en-US') + ' 个地址 · 剩余 ' + remaining.toLocaleString('en-US') + ' 个地址';
    const table = document.querySelector('tbody');
    for (const { vlan, subnet, hosts, available } of rows) {
      const row = table.insertRow();
      for (const item of [vlan, subnet, hosts, available]) row.insertCell().textContent = String(item);
    }
  } catch (error) {
    document.querySelector('#preview-error').textContent = error.message;
  }
}
