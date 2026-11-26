// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {PredictionMarketTestBase} from "./PredictionMarket.Base.t.sol";
import {PredictionMarket} from "../PredictionMarket.sol";

contract PredictionMarketResolutionTest is PredictionMarketTestBase {
    function _status() internal view returns (PredictionMarket.Status) {
        return market.status();
    }

    // ---------- propose ----------
    function test_ResolverProposesAfterClose() public {
        _propose(YES);
        assertEq(uint8(market.proposedOutcome()), YES);
        assertEq(market.proposedAt(), closeTime);
        assertEq(market.evidenceURI(), "ipfs://evidence");
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Proposed));
    }

    function test_ProposeEmitsEvent() public {
        vm.warp(closeTime);
        vm.expectEmit(true, true, false, true, address(market));
        emit PredictionMarket.OutcomeProposed(resolver, NO, "ipfs://evidence");
        vm.prank(resolver);
        market.propose(NO, "ipfs://evidence");
    }

    function test_RevertProposeByNonResolver() public {
        vm.warp(closeTime);
        address[4] memory callers = [alice, admin, finalizer, owner];
        for (uint256 i; i < callers.length; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(PredictionMarket.Unauthorized.selector);
            market.propose(YES, "x");
        }
    }

    function test_RevertProposeBeforeClose() public {
        vm.warp(closeTime - 1);
        vm.prank(resolver);
        vm.expectRevert(PredictionMarket.NotClosed.selector);
        market.propose(YES, "x");
    }

    function test_RevertProposeInvalidOutcome() public {
        vm.warp(closeTime);
        vm.startPrank(resolver);
        vm.expectRevert(PredictionMarket.InvalidSide.selector);
        market.propose(0, "x");
        vm.expectRevert(PredictionMarket.InvalidSide.selector);
        market.propose(3, "x");
        vm.stopPrank();
    }

    function test_RevertProposeEmptyEvidence() public {
        vm.warp(closeTime);
        vm.prank(resolver);
        vm.expectRevert(PredictionMarket.EmptyEvidence.selector);
        market.propose(YES, "");
    }

    function test_RevertProposeTwice() public {
        _propose(YES);
        vm.startPrank(resolver);
        vm.expectRevert(PredictionMarket.AlreadyProposed.selector);
        market.propose(YES, "x");
        vm.expectRevert(PredictionMarket.AlreadyProposed.selector);
        market.propose(NO, "x");
        vm.stopPrank();
    }

    function test_ProposeAtLatestAllowedTimeThenTooLate() public {
        vm.warp(resolveDeadline - WINDOW);
        vm.prank(resolver);
        market.propose(YES, "x"); // exactly leaves a full window
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Proposed));
    }

    function test_RevertProposeTooLate() public {
        vm.warp(resolveDeadline - WINDOW + 1);
        vm.prank(resolver);
        vm.expectRevert(PredictionMarket.ProposalTooLate.selector);
        market.propose(YES, "x");
    }

    function test_RevertProposeAfterCancel() public {
        vm.prank(admin);
        market.cancel("x");
        vm.warp(closeTime);
        vm.prank(resolver);
        vm.expectRevert(PredictionMarket.MarketInactive.selector);
        market.propose(YES, "x");
    }

    function test_RevertProposeAfterFinalize() public {
        _resolve(YES);
        vm.prank(resolver);
        vm.expectRevert(PredictionMarket.MarketInactive.selector);
        market.propose(YES, "x");
    }

    // ---------- finalize ----------
    function test_FinalizerConfirmsAfterWindow() public {
        _propose(YES);
        vm.warp(block.timestamp + WINDOW);
        vm.expectEmit(true, true, false, true, address(market));
        emit PredictionMarket.MarketFinalized(finalizer, YES);
        vm.prank(finalizer);
        market.finalize(YES);
        assertTrue(market.finalized());
        assertEq(uint8(market.winningSide()), YES);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Finalized));
    }

    function test_RevertFinalizeByNonFinalizer() public {
        _propose(YES);
        vm.warp(block.timestamp + WINDOW);
        address[4] memory callers = [resolver, admin, alice, owner]; // resolver cannot self-finalize
        for (uint256 i; i < callers.length; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(PredictionMarket.Unauthorized.selector);
            market.finalize(YES);
        }
    }

    function test_RevertFinalizeWithoutProposal() public {
        vm.warp(closeTime + WINDOW);
        vm.prank(finalizer);
        vm.expectRevert(PredictionMarket.NoProposal.selector);
        market.finalize(YES);
    }

    function test_RevertFinalizeDifferentOutcome() public {
        _propose(YES);
        vm.warp(block.timestamp + WINDOW);
        vm.startPrank(finalizer);
        vm.expectRevert(PredictionMarket.OutcomeMismatch.selector);
        market.finalize(NO);
        vm.expectRevert(PredictionMarket.OutcomeMismatch.selector);
        market.finalize(0);
        vm.stopPrank();
        assertFalse(market.finalized());
    }

    function test_RevertFinalizeDuringChallengeWindow() public {
        _propose(YES);
        vm.warp(block.timestamp + WINDOW - 1);
        vm.prank(finalizer);
        vm.expectRevert(PredictionMarket.ChallengeWindowActive.selector);
        market.finalize(YES);
    }

    function test_RevertFinalizeImmediatelyAfterPropose() public {
        _propose(NO);
        vm.prank(finalizer);
        vm.expectRevert(PredictionMarket.ChallengeWindowActive.selector);
        market.finalize(NO);
    }

    function test_FinalizeAtExactDeadlineAllowed() public {
        vm.warp(resolveDeadline - WINDOW);
        vm.prank(resolver);
        market.propose(YES, "x");
        vm.warp(resolveDeadline);
        vm.prank(finalizer);
        market.finalize(YES);
        assertTrue(market.finalized());
    }

    function test_RevertFinalizeAfterDeadline() public {
        _propose(YES);
        vm.warp(resolveDeadline + 1);
        vm.prank(finalizer);
        vm.expectRevert(PredictionMarket.ResolutionExpired.selector);
        market.finalize(YES);
    }

    function test_RevertFinalizeTwice() public {
        _resolve(YES);
        vm.prank(finalizer);
        vm.expectRevert(PredictionMarket.MarketInactive.selector);
        market.finalize(YES);
    }

    function test_RevertFinalizeAfterCancel() public {
        _propose(YES);
        vm.prank(admin);
        market.cancel("x");
        vm.warp(block.timestamp + WINDOW);
        vm.prank(finalizer);
        vm.expectRevert(PredictionMarket.MarketInactive.selector);
        market.finalize(YES);
    }

    // ---------- cancel ----------
    function test_AdminCancelsOpenMarket() public {
        vm.expectEmit(true, false, false, true, address(market));
        emit PredictionMarket.MarketCancelled(admin, "event postponed");
        vm.prank(admin);
        market.cancel("event postponed");
        assertTrue(market.cancelled());
        assertEq(market.cancelReason(), "event postponed");
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Cancelled));
        assertTrue(market.isRefund());
    }

    function test_RevertCancelByNonAdmin() public {
        address[5] memory callers = [alice, owner, resolver, finalizer, address(factory)];
        for (uint256 i; i < callers.length; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(PredictionMarket.Unauthorized.selector);
            market.cancel("x");
        }
    }

    function test_RevertCancelTwice() public {
        vm.startPrank(admin);
        market.cancel("x");
        vm.expectRevert(PredictionMarket.MarketInactive.selector);
        market.cancel("y");
        vm.stopPrank();
    }

    function test_RevertCancelAfterFinalize() public {
        _resolve(YES);
        vm.prank(admin);
        vm.expectRevert(PredictionMarket.MarketInactive.selector);
        market.cancel("x");
    }

    function test_AdminCanCancelProposedMarket() public {
        _propose(YES);
        vm.prank(admin);
        market.cancel("bad evidence");
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Cancelled));
    }

    function test_AdminCanCancelAfterExpiry() public {
        vm.warp(resolveDeadline + 1);
        vm.prank(admin);
        market.cancel("late");
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Cancelled));
    }

    // ---------- status transitions ----------
    function test_StatusTransitionsHappyPath() public {
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Open));
        vm.warp(closeTime - 1);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Open));
        vm.warp(closeTime);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Closed));
        vm.warp(closeTime + 5 days);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Closed));
        vm.prank(resolver);
        market.propose(YES, "x");
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Proposed));
        vm.warp(block.timestamp + WINDOW);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Proposed)); // still until finalize
        vm.prank(finalizer);
        market.finalize(YES);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Finalized));
        vm.warp(resolveDeadline + 365 days);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Finalized)); // stays
    }

    function test_StatusExpiredWithoutProposal() public {
        vm.warp(resolveDeadline);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Closed)); // deadline itself not expired
        vm.warp(resolveDeadline + 1);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Expired));
        assertTrue(market.isRefund());
    }

    function test_StatusExpiredOverridesUnfinalizedProposal() public {
        _propose(YES);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Proposed));
        vm.warp(resolveDeadline + 1);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Expired));
    }

    function test_StatusCancelledOverridesEverything() public {
        vm.warp(resolveDeadline + 1);
        vm.prank(admin);
        market.cancel("x");
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Cancelled));
        vm.warp(resolveDeadline + 100 days);
        assertEq(uint8(_status()), uint8(PredictionMarket.Status.Cancelled));
    }

    function test_GetInfoReflectsResolution() public {
        _seedExample();
        _resolve(YES);
        PredictionMarket.MarketInfo memory i = market.getInfo();
        assertEq(uint8(i.status), uint8(PredictionMarket.Status.Finalized));
        assertEq(uint8(i.proposedOutcome), YES);
        assertEq(uint8(i.winningSide), YES);
        assertEq(i.evidenceURI, "ipfs://evidence");
        assertEq(i.proposedAt, closeTime);
        assertFalse(i.isRefund);
    }
}
