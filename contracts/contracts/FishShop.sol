// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title FishShop
/// @notice USDT in-game utility: a player pays USDT for "golden bait" (a fixed
///         price per piece). Payment goes straight to the treasury; the bait
///         balance is kept on-chain so the game can read it with `baitOf`.
/// @dev KUB's USDT (0x21Cd...350B, 6 decimals) is an old Tether contract:
///      `transferFrom` returns nothing, so we call it with a low-level call and
///      accept both "no return data" and "returns true". The player must
///      `approve` this contract first (reset to 0 first if an allowance exists).
contract FishShop is Ownable {
    uint8 public constant MAX_QTY = 20;

    address public immutable usdt;
    uint256 public price; // USDT base units (6 decimals) per bait
    address public treasury;

    mapping(address => uint256) public baitOf;
    /// @dev bait the game server has used up for a player (server = `consumer`)
    address public consumer;

    event BaitBought(address indexed player, uint8 qty, uint256 paid);
    event BaitUsed(address indexed player, uint256 qty);
    event PriceChanged(uint256 price);
    event TreasuryChanged(address treasury);
    event ConsumerChanged(address consumer);

    error BadQty();
    error PayFailed();
    error NotConsumer();
    error NotEnoughBait();
    error ZeroAddress();

    constructor(address usdt_, uint256 price_, address treasury_) Ownable(msg.sender) {
        if (usdt_ == address(0) || treasury_ == address(0)) revert ZeroAddress();
        usdt = usdt_;
        price = price_;
        treasury = treasury_;
    }

    function buyBait(uint8 qty) external {
        if (qty == 0 || qty > MAX_QTY) revert BadQty();
        uint256 total = price * qty;
        baitOf[msg.sender] += qty;
        (bool ok, bytes memory ret) = usdt.call(
            abi.encodeWithSelector(0x23b872dd, msg.sender, treasury, total) // transferFrom
        );
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert PayFailed();
        emit BaitBought(msg.sender, qty, total);
    }

    /// @notice Server marks bait as used when a round starts with it.
    function useBait(address player, uint256 qty) external {
        if (msg.sender != consumer) revert NotConsumer();
        if (baitOf[player] < qty) revert NotEnoughBait();
        baitOf[player] -= qty;
        emit BaitUsed(player, qty);
    }

    function setPrice(uint256 price_) external onlyOwner {
        price = price_;
        emit PriceChanged(price_);
    }

    function setTreasury(address t) external onlyOwner {
        if (t == address(0)) revert ZeroAddress();
        treasury = t;
        emit TreasuryChanged(t);
    }

    function setConsumer(address c) external onlyOwner {
        consumer = c;
        emit ConsumerChanged(c);
    }
}
