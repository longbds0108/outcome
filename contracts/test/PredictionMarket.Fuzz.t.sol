// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {PredictionMarketTestBase} from "./PredictionMarket.Base.t.sol";
import {PredictionMarket} from "../PredictionMarket.sol";

contract PredictionMarketFuzzTest is PredictionMarketTestBase {
    uint256 internal constant MAXS = 1e15; // 1e9 USDC

    function _claimAmt(address who) internal returns (uint256 got) {
        uint256 before = usdc.balanceOf(who);
        vm.prank(who);
        market.claim();
        got = usdc.balanceOf(who) - before;
    }

    /// Three winners on the winning side, two losers: sum of claims <= pool, dust <= W-1.
    function testFuzz_PayoutsBoundedByPoolAndDust(uint256 w1, uint256 w2, uint256 w3, uint256 l1, uint256 l2, bool yesWins)
        public
    {
        uint256[3] memory w = [bound(w1, MIN_STAKE, MAXS), bound(w2, MIN_STAKE, MAXS), bound(w3, MIN_STAKE, MAXS)];
        uint256 losers = bound(l1, MIN_STAKE, MAXS) + bound(l2, MIN_STAKE, MAXS);
        uint256 winPool = w[0] + w[1] + w[2];
        uint256 pool = winPool + losers;
        uint8 win = yesWins ? YES : NO;
        _stake(alice, win, w[0]);
        _stake(bob, win, w[1]);
        _stake(carol, win, w[2]);
        _stake(makeAddr("dave"), win == YES ? NO : YES, bound(l1, MIN_STAKE, MAXS));
        _stake(makeAddr("erin"), win == YES ? NO : YES, bound(l2, MIN_STAKE, MAXS));
        _resolve(win);

        uint256[3] memory got = [_claimAmt(alice), _claimAmt(bob), _claimAmt(carol)];
        uint256 sum = got[0] + got[1] + got[2];
        assertLe(sum, pool, "claims exceed pool");
        assertLe(pool - sum, 2, "dust exceeds W-1");
        assertEq(usdc.balanceOf(address(market)), pool - sum, "escrow != undistributed");
        for (uint256 i; i < 3; ++i) {
            assertGe(got[i], w[i]); // never less than own stake
            assertEq(got[i], (w[i] * pool) / winPool); // exact floor share
        }
        vm.prank(makeAddr("dave"));
        vm.expectRevert(PredictionMarket.NothingToClaim.selector);
        market.claim();
    }

    /// A single winner always takes the whole pool (no dust when W == 1).
    function testFuzz_SingleWinnerTakesWholePool(uint256 w, uint256 l1, uint256 l2) public {
        w = bound(w, MIN_STAKE, MAXS);
        l1 = bound(l1, MIN_STAKE, MAXS);
        l2 = bound(l2, MIN_STAKE, MAXS);
        _stake(alice, YES, w);
        _stake(bob, NO, l1);
        _stake(carol, NO, l2);
        _resolve(YES);
        assertEq(_claimAmt(alice), w + l1 + l2);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    /// Wallet on both sides: payout depends only on the winning-side stake.
    function testFuzz_BothSidesWalletPayout(uint256 ay, uint256 an, uint256 by, uint256 cn, bool yesWins) public {
        ay = bound(ay, MIN_STAKE, MAXS);
        an = bound(an, MIN_STAKE, MAXS);
        by = bound(by, MIN_STAKE, MAXS);
        cn = bound(cn, MIN_STAKE, MAXS);
        _stake(alice, YES, ay);
        _stake(alice, NO, an);
        _stake(bob, YES, by);
        _stake(carol, NO, cn);
        uint256 pool = ay + an + by + cn;
        uint8 win = yesWins ? YES : NO;
        _resolve(win);
        uint256 expected = yesWins ? (ay * pool) / (ay + by) : (an * pool) / (an + cn);
        assertEq(_claimAmt(alice), expected);
    }

    /// Refunds return exactly each wallet's total stake, leaving zero in escrow.
    function testFuzz_CancelRefundsExactStakes(uint256 ay, uint256 an, uint256 b, bool viaExpiry) public {
        ay = bound(ay, MIN_STAKE, MAXS);
        an = bound(an, MIN_STAKE, MAXS);
        b = bound(b, MIN_STAKE, MAXS);
        _stake(alice, YES, ay);
        _stake(alice, NO, an);
        _stake(bob, NO, b);
        if (viaExpiry) {
            vm.warp(resolveDeadline + 1);
        } else {
            vm.prank(admin);
            market.cancel("x");
        }
        assertEq(_claimAmt(alice), ay + an);
        assertEq(_claimAmt(bob), b);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    /// quotePayout for an hypothetical stake equals the realised payout if that side wins.
    function testFuzz_QuoteMatchesRealisedPayout(uint256 existing, uint256 others, uint256 loser, uint256 add, bool yes)
        public
    {
        existing = bound(existing, MIN_STAKE, MAXS);
        others = bound(others, 0, MAXS);
        loser = bound(loser, MIN_STAKE, MAXS);
        add = bound(add, MIN_STAKE, MAXS);
        uint8 side = yes ? YES : NO;
        uint8 other = yes ? NO : YES;
        _stake(alice, side, existing);
        if (others >= MIN_STAKE) _stake(bob, side, others);
        _stake(carol, other, loser);
        uint256 quote = market.quotePayout(alice, side, add);
        _stake(alice, side, add);
        // vm.warp inside _resolve moves time; stakes are all placed already
        _resolve(side);
        assertEq(_claimAmt(alice), quote);
    }

    /// Status is a pure function of time for a market with no proposal / cancel.
    function testFuzz_StatusFollowsTime(uint256 dt) public {
        dt = bound(dt, 0, 30 days);
        vm.warp(START + dt);
        PredictionMarket.Status s = market.status();
        if (START + dt < closeTime) assertEq(uint8(s), uint8(PredictionMarket.Status.Open));
        else if (START + dt <= resolveDeadline) assertEq(uint8(s), uint8(PredictionMarket.Status.Closed));
        else assertEq(uint8(s), uint8(PredictionMarket.Status.Expired));
    }

    /// Stakes below minStake always revert, at or above succeed.
    function testFuzz_MinStakeBoundary(uint256 amt) public {
        amt = bound(amt, 0, 10 * MIN_STAKE);
        usdc.mint(alice, amt);
        vm.startPrank(alice);
        usdc.approve(address(market), amt);
        if (amt < MIN_STAKE) {
            vm.expectRevert(PredictionMarket.StakeTooSmall.selector);
            market.place(YES, amt);
        } else {
            market.place(YES, amt);
            assertEq(market.totalYes(), amt);
        }
        vm.stopPrank();
    }
}
