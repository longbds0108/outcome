// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {PredictionMarket} from "../PredictionMarket.sol";
import {PredictionMarketFactory} from "../PredictionMarketFactory.sol";
import {MockERC20} from "../test-helpers/MockERC20.sol";

abstract contract PredictionMarketTestBase is Test {
    MockERC20 internal usdc;
    PredictionMarketFactory internal factory;
    PredictionMarket internal market;

    address internal owner = makeAddr("owner");
    address internal admin = makeAddr("admin");
    address internal resolver = makeAddr("resolver");
    address internal finalizer = makeAddr("finalizer");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");

    uint8 internal constant YES = 1;
    uint8 internal constant NO = 2;

    uint256 internal constant START = 1_000_000;
    uint64 internal constant CLOSE_OFFSET = 1 days;
    uint64 internal constant WINDOW = 1 hours;
    uint64 internal constant DEADLINE_OFFSET = 8 days; // from START
    uint256 internal constant MIN_STAKE = 1e6;
    uint256 internal constant U = 1e6; // 1 USDC

    uint64 internal closeTime;
    uint64 internal resolveDeadline;

    function setUp() public virtual {
        vm.warp(START);
        usdc = new MockERC20("Mock USDC", "mUSDC", 6);
        factory = new PredictionMarketFactory(owner, usdc);
        closeTime = uint64(START + CLOSE_OFFSET);
        resolveDeadline = uint64(START + DEADLINE_OFFSET);
        vm.prank(owner);
        market = PredictionMarket(factory.createMarket(_params()));
    }

    function _params() internal view returns (PredictionMarketFactory.CreateParams memory p) {
        p.question = "Will it rain?";
        p.rules = "Resolves Yes if it rains.";
        p.source = "weather.example";
        p.closeTime = closeTime;
        p.resolveDeadline = resolveDeadline;
        p.challengeWindow = WINDOW;
        p.minStake = MIN_STAKE;
        p.admin = admin;
        p.resolver = resolver;
        p.finalizer = finalizer;
    }

    function _marketParams() internal view returns (PredictionMarket.MarketParams memory p) {
        p.question = "Will it rain?";
        p.rules = "Resolves Yes if it rains.";
        p.source = "weather.example";
        p.closeTime = closeTime;
        p.resolveDeadline = resolveDeadline;
        p.challengeWindow = WINDOW;
        p.minStake = MIN_STAKE;
        p.admin = admin;
        p.resolver = resolver;
        p.finalizer = finalizer;
    }

    function _stake(address who, uint8 side, uint256 amount) internal {
        usdc.mint(who, amount);
        vm.startPrank(who);
        usdc.approve(address(market), amount);
        market.place(side, amount);
        vm.stopPrank();
    }

    function _propose(uint8 outcome) internal {
        vm.warp(closeTime);
        vm.prank(resolver);
        market.propose(outcome, "ipfs://evidence");
    }

    /// @dev Warps past close, proposes, waits out the challenge window, finalizes.
    function _resolve(uint8 outcome) internal {
        _propose(outcome);
        vm.warp(block.timestamp + WINDOW);
        vm.prank(finalizer);
        market.finalize(outcome);
    }

    /// @dev Yes 60 (alice 6, bob 54) / No 40 (carol 40) USDC.
    function _seedExample() internal {
        _stake(alice, YES, 6 * U);
        _stake(bob, YES, 54 * U);
        _stake(carol, NO, 40 * U);
    }
}
