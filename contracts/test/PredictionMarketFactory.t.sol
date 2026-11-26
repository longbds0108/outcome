// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Vm} from "forge-std/Vm.sol";
import {PredictionMarketTestBase} from "./PredictionMarket.Base.t.sol";
import {PredictionMarket} from "../PredictionMarket.sol";
import {PredictionMarketFactory} from "../PredictionMarketFactory.sol";

contract PredictionMarketFactoryTest is PredictionMarketTestBase {
    // ---------- constructor ----------
    function test_ConstructorSetsOwnerAndUsdc() public view {
        assertEq(factory.owner(), owner);
        assertEq(address(factory.usdc()), address(usdc));
        assertEq(factory.marketCount(), 1); // setUp created one
    }

    function test_RevertConstructorZeroUsdc() public {
        vm.expectRevert(PredictionMarketFactory.ZeroAddress.selector);
        new PredictionMarketFactory(owner, IERC20(address(0)));
    }

    function test_RevertConstructorZeroOwner() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableInvalidOwner.selector, address(0)));
        new PredictionMarketFactory(address(0), usdc);
    }

    // ---------- createMarket: access ----------
    function test_OwnerCreatesMarketAndRegistersIt() public {
        vm.prank(owner);
        address m = factory.createMarket(_params());
        assertEq(factory.marketCount(), 2);
        assertEq(factory.marketAt(1), m);
        assertTrue(factory.isMarket(m));
        assertEq(factory.markets(1), m);
        PredictionMarket pm = PredictionMarket(m);
        assertEq(pm.factory(), address(factory));
        assertEq(address(pm.usdc()), address(usdc));
        assertEq(pm.admin(), admin);
        assertEq(pm.resolver(), resolver);
        assertEq(pm.finalizer(), finalizer);
        assertEq(pm.minStake(), MIN_STAKE);
    }

    function test_RevertNonOwnerCreate() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        factory.createMarket(p);
    }

    function test_RevertAdminCannotCreateUnlessOwner() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        vm.prank(admin);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, admin));
        factory.createMarket(p);
    }

    function test_EmitsMarketCreated() public {
        // topic2 (market address) is not known in advance
        vm.expectEmit(true, false, true, true, address(factory));
        emit PredictionMarketFactory.MarketCreated(1, address(0), owner, "Will it rain?", closeTime, resolveDeadline);
        vm.prank(owner);
        factory.createMarket(_params());
    }

    function test_MarketCreatedEventMarketMatchesRegistry() public {
        vm.recordLogs();
        vm.prank(owner);
        address m = factory.createMarket(_params());
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool found;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter == address(factory)
                && logs[i].topics[0] == PredictionMarketFactory.MarketCreated.selector) {
                found = true;
                assertEq(address(uint160(uint256(logs[i].topics[2]))), m);
                assertEq(uint256(logs[i].topics[1]), 1);
            }
        }
        assertTrue(found);
    }

    // ---------- createMarket: validation ----------
    function test_RevertEmptyQuestion() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.question = "";
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.EmptyQuestion.selector);
        factory.createMarket(p);
    }

    function test_RevertEmptyRules() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.rules = "";
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.EmptyRules.selector);
        factory.createMarket(p);
    }

    function test_EmptySourceAllowed() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.source = "";
        vm.prank(owner);
        factory.createMarket(p);
        assertEq(factory.marketCount(), 2);
    }

    function test_RevertCloseTimeNotInFuture() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.closeTime = uint64(block.timestamp);
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.InvalidCloseTime.selector);
        factory.createMarket(p);
    }

    function test_RevertCloseTimeInPast() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.closeTime = uint64(block.timestamp - 1);
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.InvalidCloseTime.selector);
        factory.createMarket(p);
    }

    function test_RevertChallengeWindowTooShort() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.challengeWindow = 59;
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.InvalidChallengeWindow.selector);
        factory.createMarket(p);
    }

    function test_RevertChallengeWindowTooLong() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.challengeWindow = 30 days + 1;
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.InvalidChallengeWindow.selector);
        factory.createMarket(p);
    }

    function test_ChallengeWindowBoundsAccepted() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.challengeWindow = 60;
        p.resolveDeadline = p.closeTime + 121;
        vm.prank(owner);
        factory.createMarket(p);
        p.challengeWindow = 30 days;
        p.resolveDeadline = p.closeTime + 60 days + 1;
        vm.prank(owner);
        factory.createMarket(p);
        assertEq(factory.marketCount(), 3);
    }

    function test_RevertResolveDeadlineTooEarly() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.resolveDeadline = p.closeTime + 2 * WINDOW; // must be strictly greater
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.InvalidResolveDeadline.selector);
        factory.createMarket(p);
    }

    function test_RevertZeroAdmin() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.admin = address(0);
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.ZeroAddress.selector);
        factory.createMarket(p);
    }

    function test_RevertZeroResolver() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.resolver = address(0);
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.ZeroAddress.selector);
        factory.createMarket(p);
    }

    function test_RevertZeroFinalizer() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.finalizer = address(0);
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.ZeroAddress.selector);
        factory.createMarket(p);
    }

    function test_RevertResolverEqualsFinalizer() public {
        PredictionMarketFactory.CreateParams memory p = _params();
        p.finalizer = resolver;
        vm.prank(owner);
        vm.expectRevert(PredictionMarketFactory.ResolverIsFinalizer.selector);
        factory.createMarket(p);
    }

    // ---------- registry ----------
    function _createMore(uint256 n) internal {
        for (uint256 i; i < n; ++i) {
            vm.prank(owner);
            factory.createMarket(_params());
        }
    }

    function test_MarketAtReturnsEntriesAndRevertsOutOfBounds() public {
        _createMore(2);
        assertEq(factory.marketCount(), 3);
        assertEq(factory.marketAt(0), address(market));
        vm.expectRevert(PredictionMarketFactory.MarketIndexOutOfBounds.selector);
        factory.marketAt(3);
    }

    function test_GetMarketsPagination() public {
        _createMore(4); // 5 total
        address[] memory all = factory.getMarkets(0, 100);
        assertEq(all.length, 5);
        for (uint256 i; i < 5; ++i) assertEq(all[i], factory.marketAt(i));

        address[] memory page = factory.getMarkets(1, 2);
        assertEq(page.length, 2);
        assertEq(page[0], factory.marketAt(1));
        assertEq(page[1], factory.marketAt(2));

        address[] memory tail = factory.getMarkets(3, 10); // clamped
        assertEq(tail.length, 2);
        assertEq(tail[1], factory.marketAt(4));
    }

    function test_GetMarketsEdgeCases() public {
        _createMore(2);
        assertEq(factory.getMarkets(0, 0).length, 0); // zero limit
        assertEq(factory.getMarkets(3, 5).length, 0); // offset == count
        assertEq(factory.getMarkets(100, 5).length, 0); // offset past end
        assertEq(factory.getMarkets(2, 5).length, 1);
    }

    function testFuzz_GetMarketsClamped(uint8 count, uint8 offset, uint8 limit) public {
        count = uint8(bound(count, 0, 12));
        _createMore(count); // plus the 1 from setUp
        uint256 total = uint256(count) + 1;
        address[] memory page = factory.getMarkets(offset, limit);
        uint256 expected = offset >= total ? 0 : total - offset;
        if (limit < expected) expected = limit;
        assertEq(page.length, expected);
        for (uint256 i; i < page.length; ++i) assertEq(page[i], factory.marketAt(offset + i));
    }

    // ---------- Ownable2Step ----------
    function test_TwoStepOwnershipTransfer() public {
        vm.prank(owner);
        factory.transferOwnership(alice);
        assertEq(factory.owner(), owner); // not yet
        vm.prank(alice);
        factory.acceptOwnership();
        assertEq(factory.owner(), alice);

        vm.prank(alice);
        factory.createMarket(_params());
        PredictionMarketFactory.CreateParams memory p = _params();
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, owner));
        factory.createMarket(p);
    }
}
