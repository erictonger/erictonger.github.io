"""Offline IPv4 planner for an empty site block. No network I/O or reservations."""
from ipaddress import IPv4Network
from math import ceil

PEAKS = {10: 80, 20: 72, 30: 150, 40: 360, 50: 80, 60: 180}
POOL = '10.64.32.0/21'


def prefix_for(peak, growth_pct=25, reserved=1):
    if any(type(x) is not int for x in (peak, growth_pct, reserved)):
        raise TypeError('integer quantities required')
    if peak < 1 or growth_pct < 0 or reserved < 1:
        raise ValueError('invalid sizing inputs')
    required = (peak * (100 + growth_pct) + 99) // 100 + reserved + 2
    bits = (required - 1).bit_length()
    if bits > 32:
        raise ValueError('IPv4 capacity exceeded')
    return 32 - bits


def plan(pool, peaks):
    parent = IPv4Network(pool, strict=True)
    if not peaks or any(type(v) is not int or not 1 <= v <= 4094 for v in peaks):
        raise ValueError('invalid VLANs')
    items = sorted((prefix_for(n), vlan) for vlan, n in peaks.items())
    cursor = int(parent.network_address)
    result = {}
    for prefix, vlan in items:
        block_size = 1 << (32 - prefix)
        if cursor + block_size - 1 > int(parent.broadcast_address):
            raise ValueError('insufficient site space')
        subnet = IPv4Network((cursor, prefix), strict=True)
        result[vlan] = subnet
        cursor += block_size
    return result


if __name__ == '__main__':
    nets = plan(POOL, PEAKS)
    for vlan, net in nets.items():
        print(f'{vlan:>2}  {str(net):<18} hosts={net.num_addresses-2:>3}  required={ceil(PEAKS[vlan]*1.25)+1:>3}')
    assigned = sum(n.num_addresses for n in nets.values())
    print(f'assigned={assigned}  remaining={IPv4Network(POOL).num_addresses-assigned}')
