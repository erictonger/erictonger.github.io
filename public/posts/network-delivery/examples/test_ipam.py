import unittest
from ipaddress import IPv4Network
from itertools import combinations
from ipam import plan, prefix_for, POOL, PEAKS


class TestPlan(unittest.TestCase):
    def test_site(self):
        result = plan(POOL, PEAKS)
        self.assertEqual({k:str(n) for k,n in result.items()}, {
            40:'10.64.32.0/23', 30:'10.64.34.0/24', 60:'10.64.35.0/24',
            10:'10.64.36.0/25', 20:'10.64.36.128/25', 50:'10.64.37.0/25'})
        self.assertTrue(all(n.subnet_of(IPv4Network(POOL)) for n in result.values()))
        self.assertFalse(any(a.overlaps(b) for a,b in combinations(result.values(),2)))
        self.assertEqual(sum(n.num_addresses for n in result.values()),1408)

    def test_order(self):
        self.assertEqual(plan(POOL, PEAKS),plan(POOL,dict(reversed(list(PEAKS.items())))))

    def test_too_small(self):
        with self.assertRaises(ValueError):
            plan('10.64.32.0/22',PEAKS)

    def test_host_bits(self):
        with self.assertRaises(ValueError):
            plan('10.64.32.1/21',PEAKS)

    def test_invalid_input(self):
        for peaks in ({}, {10:0}, {10:-1}, {4095:2}, {20:True}, {10:2.1}):
            with self.assertRaises((TypeError,ValueError)):
                plan(POOL,peaks)

    def test_boundary(self):
        self.assertEqual(prefix_for(100),25)
        self.assertEqual(prefix_for(101),24)
        self.assertEqual(prefix_for(1,0),30)


if __name__=='__main__':
    unittest.main()
