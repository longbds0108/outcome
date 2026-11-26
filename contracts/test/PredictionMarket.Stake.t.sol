// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {PredictionMarketTestBase} from "./PredictionMarket.Base.t.sol";
import {PredictionMarket} from "../PredictionMarket.sol";

contract PredictionMarketStakeTest is PredictionMarketTestBase {
    // ---------- deployment ----------
    function test_DeploymentState() public view {
        assertEq(address(market.usdc()), address(usdc));
        assertEq(market.factory(), address(factory));
        assertEq(market.admin(), admin);
        assertEq(market.resolver(), resolver);
        assertEq(market.finalizer(), finalizer);
        assertEq(market.closeTime(), closeTime);
        assertEq(market.resolveDeadline(), resolveDeadline);
        assertEq(market.challengeWindow(), WINDOW);
        assertEq(market.minStake(), MIN_STAKE);
        assertEq(market.question(), "Will it rain?");
        assertEq(market.rules(), "Resolves Yes if it rains.");
        assertEq(market.source(), "weather.example");
        assertEq(market.totalYes() + market.totalNo(), 0);
        assertEq(uint8(market.status()), uint8(PredictionMarket.Status.Open));
        assertFalse(market.isRefund());
    }

    function test_RulesHashCommitsToTerms() public view {
        bytes32 expected = keccak256(
            abi.encode("Will it rain?", "Resolves Yes if it rains.", "weather.example", closeTime, resolveDeadline, WINDOW)
        );
        assertEq(market.rulesHash(), expected);
    }

    function test_GetInfoSnapshot() public {
        _stake(alice, YES, 3 * U);
        _stake(bob, NO, 2 * U);
        PredictionMarket.MarketInfo memory i = market.getInfo();
        assertEq(i.admin, admin);
        assertEq(i.resolver, resolver);
        assertEq(i.finalizer, finalizer);
        assertEq(i.question, "Will it rain?");
        assertEq(i.rulesHash, market.rulesHash());
        assertEq(i.closeTime, closeTime);
        assertEq(i.resolveDeadline, resolveDeadline);
        assertEq(i.challengeWindow, WINDOW);
        assertEq(i.minStake, MIN_STAKE);
        assertEq(uint8(i.status), uint8(PredictionMarket.Status.Open));
        assertEq(i.totalYes, 3 * U);
        assertEq(i.totalNo, 2 * U);
        assertEq(uint8(i.proposedOutcome), 0);
        assertFalse(i.isRefund);
    }

    function test_DirectDeployRecordsDeployerAsFactory() public {
        PredictionMarket m = new PredictionMarket(IERC20(address(usdc)), _marketParams());
        assertEq(m.factory(), address(this));
    }

    function test_RevertDirectDeployZeroUsdc() public {
        PredictionMarket.MarketParams memory p = _marketParams();
        vm.expectRevert(PredictionMarket.ZeroAddress.selector);
        new PredictionMarket(IERC20(address(0)), p);
    }

    function test_RevertDirectDeployValidation() public {
        PredictionMarket.MarketParams memory p = _marketParams();
        p.question = "";
        vm.expectRevert(PredictionMarket.EmptyQuestion.selector);
        new PredictionMarket(IERC20(address(usdc)), p);

        p = _marketParams();
        p.rules = "";
        vm.expectRevert(PredictionMarket.EmptyRules.selector);
        new PredictionMarket(IERC20(address(usdc)), p);

        p = _marketParams();
        p.closeTime = uint64(block.timestamp);
        vm.expectRevert(PredictionMarket.InvalidCloseTime.selector);
        new PredictionMarket(IERC20(address(usdc)), p);

        p = _marketParams();
        p.challengeWindow = 59;
        vm.expectRevert(PredictionMarket.InvalidChallengeWindow.selector);
        new PredictionMarket(IERC20(address(usdc)), p);

        p = _marketParams();
        p.resolveDeadline = p.closeTime + 2 * p.challengeWindow;
        vm.expectRevert(PredictionMarket.InvalidResolveDeadline.selector);
        new PredictionMarket(IERC20(address(usdc)), p);

        p = _marketParams();
        p.finalizer = p.resolver;
        vm.expectRevert(PredictionMarket.ResolverIsFinalizer.selector);
        new PredictionMarket(IERC20(address(usdc)), p);

        p = _marketParams();
        p.admin = address(0);
        vm.expectRevert(PredictionMarket.ZeroAddress.selector);
        new PredictionMarket(IERC20(address(usdc)), p);
    }

    // ---------- place ----------
    function test_PlaceYesAndNoUpdatesPoolsAndEscrow() public {
        _stake(alice, YES, 6 * U);
        _stake(bob, NO, 4 * U);
        assertEq(market.totalYes(), 6 * U);
        assertEq(market.totalNo(), 4 * U);
        assertEq(market.stake(alice, YES), 6 * U);
        assertEq(market.stake(bob, NO), 4 * U);
        assertEq(usdc.balanceOf(address(market)), 10 * U);
        assertEq(usdc.balanceOf(alice), 0);
    }

    function test_PlaceEmitsPositionPlaced() public {
        _stake(bob, NO, 4 * U);
        usdc.mint(alice, 6 * U);
        vm.startPrank(alice);
        usdc.approve(address(market), 6 * U);
        vm.expectEmit(true, true, false, true, address(market));
        emit PredictionMarket.PositionPlaced(alice, YES, 6 * U, 6 * U, 4 * U);
        market.place(YES, 6 * U);
        vm.stopPrank();
    }

    function test_WalletCanStakeBothSidesAndAccumulate() public {
        _stake(alice, YES, 5 * U);
        _stake(alice, NO, 7 * U);
        _stake(alice, YES, 2 * U);
        assertEq(market.stake(alice, YES), 7 * U);
        assertEq(market.stake(alice, NO), 7 * U);
        assertEq(market.totalYes(), 7 * U);
        assertEq(market.totalNo(), 7 * U);
        (uint256 y, uint256 n,,,) = market.positionOf(alice);
        assertEq(y, 7 * U);
        assertEq(n, 7 * U);
    }

    function test_PlaceAtExactlyMinStakeSucceeds() public {
        _stake(alice, YES, MIN_STAKE);
        assertEq(market.totalYes(), MIN_STAKE);
    }

    function test_RevertPlaceBelowMinStake() public {
        usdc.mint(alice, 10 * U);
        vm.startPrank(alice);
        usdc.approve(address(market), 10 * U);
        vm.expectRevert(PredictionMarket.StakeTooSmall.selector);
        market.place(YES, MIN_STAKE - 1);
        vm.stopPrank();
    }

    function test_RevertPlaceInvalidSide() public {
        usdc.mint(alice, 10 * U);
        vm.startPrank(alice);
        usdc.approve(address(market), 10 * U);
        vm.expectRevert(PredictionMarket.InvalidSide.selector);
        market.place(0, 2 * U);
        vm.expectRevert(PredictionMarket.InvalidSide.selector);
        market.place(3, 2 * U);
        vm.stopPrank();
    }

    function test_RevertPlaceAtAndAfterCloseTime() public {
        usdc.mint(alice, 10 * U);
        vm.startPrank(alice);
        usdc.approve(address(market), 10 * U);
        vm.warp(closeTime - 1);
        market.place(YES, 2 * U); // last open second
        vm.warp(closeTime);
        vm.expectRevert(PredictionMarket.NotOpen.selector);
        market.place(YES, 2 * U);
        vm.warp(closeTime + 1 days);
        vm.expectRevert(PredictionMarket.NotOpen.selector);
        market.place(NO, 2 * U);
        vm.stopPrank();
    }

    function test_RevertPlaceWhenCancelled() public {
        vm.prank(admin);
        market.cancel("called off");
        usdc.mint(alice, 10 * U);
        vm.startPrank(alice);
        usdc.approve(address(market), 10 * U);
        vm.expectRevert(PredictionMarket.NotOpen.selector);
        market.place(YES, 2 * U);
        vm.stopPrank();
    }

    function test_RevertPlaceWithoutAllowance() public {
        usdc.mint(alice, 10 * U);
        vm.prank(alice);
        vm.expectRevert();
        market.place(YES, 2 * U);
    }

    function test_RevertPlaceFeeOnTransferToken() public {
        usdc.setFeeBps(100);
        usdc.mint(alice, 10 * U);
        vm.startPrank(alice);
        usdc.approve(address(market), 10 * U);
        vm.expectRevert(PredictionMarket.UnexpectedReceivedAmount.selector);
        market.place(YES, 2 * U);
        vm.stopPrank();
    }

    function test_DonationsExcludedFromPools() public {
        usdc.mint(address(market), 100 * U); // direct donation
        _stake(alice, YES, 6 * U);
        _stake(bob, NO, 4 * U);
        _resolve(YES);
        vm.prank(alice);
        market.claim();
        assertEq(usdc.balanceOf(alice), 10 * U); // donation is not paid out
    }

    function testFuzz_PlaceAccumulates(uint96 a, uint96 b, bool side) public {
        uint256 x = bound(a, MIN_STAKE, 1e15);
        uint256 y = bound(b, MIN_STAKE, 1e15);
        uint8 s = side ? YES : NO;
        _stake(alice, s, x);
        _stake(alice, s, y);
        assertEq(market.stake(alice, s), x + y);
        assertEq(side ? market.totalYes() : market.totalNo(), x + y);
        assertEq(usdc.balanceOf(address(market)), x + y);
    }
}
