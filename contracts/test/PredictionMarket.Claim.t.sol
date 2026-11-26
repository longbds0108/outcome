// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {PredictionMarketTestBase} from "./PredictionMarket.Base.t.sol";
import {PredictionMarket} from "../PredictionMarket.sol";

contract PredictionMarketClaimTest is PredictionMarketTestBase {
    function _claim(address who) internal returns (uint256 got) {
        uint256 before = usdc.balanceOf(who);
        vm.prank(who);
        market.claim();
        got = usdc.balanceOf(who) - before;
    }

    // ---------- payout math ----------
    function test_ExamplePayoutYes60No40_SixOnYesGetsTen() public {
        _seedExample();
        _resolve(YES);
        assertEq(_claim(alice), 10 * U); // 6 * 100 / 60
        assertEq(_claim(bob), 90 * U); // 54 * 100 / 60
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function test_ExamplePayoutNoWins() public {
        _seedExample();
        _resolve(NO);
        assertEq(_claim(carol), 100 * U);
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.NothingToClaim.selector);
        market.claim();
    }

    function test_ClaimEmitsEvent() public {
        _seedExample();
        _resolve(YES);
        vm.expectEmit(true, false, false, true, address(market));
        emit PredictionMarket.Claimed(alice, 10 * U, false);
        vm.prank(alice);
        market.claim();
    }

    function test_LosersGetNothing() public {
        _seedExample();
        _resolve(YES);
        vm.prank(carol);
        vm.expectRevert(PredictionMarket.NothingToClaim.selector);
        market.claim();
    }

    function test_NonParticipantGetsNothing() public {
        _seedExample();
        _resolve(YES);
        vm.prank(makeAddr("stranger"));
        vm.expectRevert(PredictionMarket.NothingToClaim.selector);
        market.claim();
    }

    function test_RevertDoubleClaim() public {
        _seedExample();
        _resolve(YES);
        _claim(alice);
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.AlreadyClaimed.selector);
        market.claim();
        assertEq(usdc.balanceOf(alice), 10 * U);
    }

    function test_RevertClaimBeforeSettlement() public {
        _seedExample();
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.NotClaimable.selector);
        market.claim();
        _propose(YES);
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.NotClaimable.selector); // proposed but not finalized
        market.claim();
        vm.warp(block.timestamp + WINDOW);
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.NotClaimable.selector);
        market.claim();
    }

    function test_WalletOnBothSidesGetsWinningSideShareOnly() public {
        _stake(alice, YES, 10 * U);
        _stake(alice, NO, 30 * U);
        _stake(bob, YES, 30 * U);
        _stake(carol, NO, 10 * U);
        // Yes=40, No=40, pool=80. alice Yes 10 -> 20
        _resolve(YES);
        assertEq(_claim(alice), 20 * U);
        assertEq(_claim(bob), 60 * U);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function test_OneSidedWinnerGetsStakeBack() public {
        _stake(alice, YES, 5 * U);
        _stake(bob, YES, 7 * U);
        _resolve(YES);
        assertFalse(market.isRefund());
        assertEq(_claim(alice), 5 * U);
        assertEq(_claim(bob), 7 * U);
    }

    // ---------- refunds ----------
    function test_RefundsOnCancel() public {
        _seedExample();
        _stake(alice, NO, 3 * U); // alice on both sides
        vm.prank(admin);
        market.cancel("void");
        assertTrue(market.isRefund());
        vm.expectEmit(true, false, false, true, address(market));
        emit PredictionMarket.Claimed(alice, 9 * U, true);
        assertEq(_claim(alice), 9 * U);
        assertEq(_claim(bob), 54 * U);
        assertEq(_claim(carol), 40 * U);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function test_RefundsAfterExpiryWithoutAdminAction() public {
        _seedExample();
        vm.warp(resolveDeadline + 1);
        assertEq(uint8(market.status()), uint8(PredictionMarket.Status.Expired));
        assertEq(_claim(alice), 6 * U);
        assertEq(_claim(bob), 54 * U);
        assertEq(_claim(carol), 40 * U);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function test_RefundsAfterExpiryWithUnfinalizedProposal() public {
        _seedExample();
        _propose(YES);
        vm.warp(resolveDeadline + 1);
        assertEq(_claim(carol), 40 * U);
        assertEq(_claim(alice), 6 * U);
    }

    function test_NoRefundAtExactlyDeadline() public {
        _seedExample();
        vm.warp(resolveDeadline);
        assertFalse(market.isRefund());
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.NotClaimable.selector);
        market.claim();
    }

    function test_RefundWhenWinningSideHasNoStake() public {
        _stake(alice, NO, 5 * U);
        _stake(bob, NO, 7 * U);
        _resolve(YES); // nobody backed Yes
        assertTrue(market.isRefund());
        assertEq(_claim(alice), 5 * U);
        assertEq(_claim(bob), 7 * U);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function test_RefundWhenNoOneStakedAtAllHasNothingToClaim() public {
        _resolve(YES);
        assertTrue(market.isRefund());
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.NothingToClaim.selector);
        market.claim();
    }

    function test_RevertDoubleClaimOnRefund() public {
        _seedExample();
        vm.prank(admin);
        market.cancel("void");
        _claim(alice);
        vm.prank(alice);
        vm.expectRevert(PredictionMarket.AlreadyClaimed.selector);
        market.claim();
    }

    function test_CancelledMarketNotClaimablePayoutEvenIfProposed() public {
        _seedExample();
        _propose(YES);
        vm.prank(admin);
        market.cancel("void");
        assertEq(_claim(carol), 40 * U); // refund, not zero
    }

    // ---------- positionOf ----------
    function test_PositionOfLifecycle() public {
        _seedExample();
        (uint256 y, uint256 n, bool c, uint256 claimable, bool refund) = market.positionOf(alice);
        assertEq(y, 6 * U);
        assertEq(n, 0);
        assertFalse(c);
        assertEq(claimable, 0); // unsettled
        assertFalse(refund);

        _resolve(YES);
        (,, c, claimable, refund) = market.positionOf(alice);
        assertEq(claimable, 10 * U);
        assertFalse(refund);
        (,,, claimable,) = market.positionOf(carol);
        assertEq(claimable, 0);

        _claim(alice);
        (,, c, claimable,) = market.positionOf(alice);
        assertTrue(c);
        assertEq(claimable, 0);
    }

    function test_PositionOfRefund() public {
        _seedExample();
        vm.warp(resolveDeadline + 1);
        (,,, uint256 claimable, bool refund) = market.positionOf(carol);
        assertTrue(refund);
        assertEq(claimable, 40 * U);
    }

    // ---------- quotePayout ----------
    function test_QuotePayoutExistingPosition() public {
        _seedExample();
        // alice has 6 on Yes; if Yes wins with no additions -> 10
        assertEq(market.quotePayout(alice, YES, 0), 10 * U);
        assertEq(market.quotePayout(carol, NO, 0), 100 * U);
        assertEq(market.quotePayout(alice, NO, 0), 0); // no No stake: 0 * pool / 40
    }

    function test_QuotePayoutWithAddedStake() public {
        _seedExample();
        // alice adds 4 on Yes: stake 10, side 64, pool 104 -> 10*104/64 = 16.25
        assertEq(market.quotePayout(alice, YES, 4 * U), (10 * U * 104 * U) / (64 * U));
        // a stranger adds 10 on No: side 50, pool 110 -> 10*110/50 = 22
        assertEq(market.quotePayout(makeAddr("s"), NO, 10 * U), 22 * U);
    }

    function test_QuotePayoutInvalidSideOrEmptyPoolReturnsZero() public {
        assertEq(market.quotePayout(alice, 0, 5 * U), 0);
        assertEq(market.quotePayout(alice, 3, 5 * U), 0);
        assertEq(market.quotePayout(alice, YES, 0), 0); // empty market, zero denominator
        assertEq(market.quotePayout(alice, YES, 5 * U), 5 * U); // sole staker gets pool = stake
    }

    function test_QuotePayoutIsLifecycleIndependent() public {
        _seedExample();
        vm.warp(resolveDeadline + 1);
        assertEq(market.quotePayout(alice, YES, 0), 10 * U);
    }

    // ---------- dust ----------
    function test_DustIsLockedAndBounded() public {
        // 3 Yes wallets x 1 unit-ish, No pool makes division inexact
        _stake(alice, YES, MIN_STAKE);
        _stake(bob, YES, MIN_STAKE);
        _stake(carol, YES, MIN_STAKE);
        address dave = makeAddr("dave");
        _stake(dave, NO, MIN_STAKE + 1); // pool = 4e6+1, yes = 3e6
        _resolve(YES);
        uint256 pool = 4 * MIN_STAKE + 1;
        uint256 paid = _claim(alice) + _claim(bob) + _claim(carol);
        assertLe(paid, pool);
        assertLe(pool - paid, 2); // W-1 = 2
        assertEq(usdc.balanceOf(address(market)), pool - paid);
    }
}
