// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/// @title FishCatch
/// @notice Fish NFTs (ERC-721). A player proves, with a ticket signed by the
///         game server, that they solved puzzles in time; `claim` records a
///         randomness request and `reveal` mints the fish.
/// @dev KUB notes: compile with evmVersion istanbul; OpenZeppelin 5.0.2;
///      `_mint` (not `_safeMint`) so smart-account wallets are not blocked;
///      no tx.origin checks. The ticket signature is from the server's EOA,
///      so ecrecover is fine. Players never sign messages.
///      The randomness here is a TESTNET STAND-IN (blockhash). On mainnet,
///      override `_randomSeed` / the request flow with Durian Entropy.
contract FishCatch is ERC721, Ownable {
    uint8 public constant MAX_BATCH = 10;
    uint8 public constant TIERS = 5;

    struct Pending {
        address player;
        uint8 count;
        uint64 blockNumber;
        bool done;
    }

    struct Fish {
        uint8 tier; // 0 common ... 4 legendary
        uint32 weightGrams;
        uint64 caughtAt;
    }

    address public ticketSigner;
    uint256 public nextTokenId = 1;
    uint256 public nextRequestId = 1;
    string private _baseTokenURI;

    mapping(uint256 => bool) public nonceUsed;
    mapping(uint256 => Pending) public pending;
    mapping(uint256 => Fish) public fishOf;

    // cumulative rarity thresholds out of 100: 55 / 25 / 13 / 6 / 1
    uint8[5] private _threshold = [55, 80, 93, 99, 100];
    // weight range per tier, in grams
    uint32[5] private _minWeight = [200, 800, 3000, 12000, 40000];
    uint32[5] private _maxWeight = [800, 3000, 12000, 40000, 150000];

    event CatchRequested(uint256 indexed requestId, address indexed player, uint8 count);
    event FishCaught(uint256 indexed requestId, address indexed player, uint256 indexed tokenId, uint8 tier, uint32 weightGrams);
    event SignerChanged(address signer);

    error BadCount();
    error TicketExpired();
    error TicketUsed();
    error BadSignature();
    error UnknownRequest();
    error AlreadyRevealed();
    error TooEarly();

    constructor(address signer_) ERC721("KUB Cast Fish", "FISH") Ownable(msg.sender) {
        ticketSigner = signer_;
        emit SignerChanged(signer_);
    }

    // ---------------------------------------------------------------- admin

    function setTicketSigner(address signer_) external onlyOwner {
        ticketSigner = signer_;
        emit SignerChanged(signer_);
    }

    function setBaseURI(string calldata uri) external onlyOwner {
        _baseTokenURI = uri;
    }

    // ---------------------------------------------------------------- claim

    /// @notice Claim `count` fish. The server signs keccak(chainid, contract,
    ///         player, count, nonce, expiry); `nonce` is single-use.
    function claim(uint8 count, uint256 nonce, uint64 expiry, bytes calldata sig) external returns (uint256 requestId) {
        if (count == 0 || count > MAX_BATCH) revert BadCount();
        if (block.timestamp > expiry) revert TicketExpired();
        if (nonceUsed[nonce]) revert TicketUsed();

        bytes32 digest = MessageHashUtils.toEthSignedMessageHash(
            keccak256(abi.encode(block.chainid, address(this), msg.sender, count, nonce, expiry))
        );
        if (ECDSA.recover(digest, sig) != ticketSigner) revert BadSignature();

        nonceUsed[nonce] = true;
        requestId = nextRequestId++;
        pending[requestId] = Pending(msg.sender, count, uint64(block.number), false);
        emit CatchRequested(requestId, msg.sender, count);
    }

    /// @notice Mint the fish for a request. Anyone may call (the web app does).
    function reveal(uint256 requestId) external {
        Pending storage p = pending[requestId];
        if (p.player == address(0)) revert UnknownRequest();
        if (p.done) revert AlreadyRevealed();
        if (block.number <= uint256(p.blockNumber) + 1) revert TooEarly();
        p.done = true;

        uint256 seed = _randomSeed(requestId, p.blockNumber);
        for (uint8 i = 0; i < p.count; i++) {
            uint256 r = uint256(keccak256(abi.encode(seed, i)));
            (uint8 tier, uint32 weightGrams) = _rollFish(r);
            uint256 tokenId = nextTokenId++;
            fishOf[tokenId] = Fish(tier, weightGrams, uint64(block.timestamp));
            _mint(p.player, tokenId);
            emit FishCaught(requestId, p.player, tokenId, tier, weightGrams);
        }
    }

    // ------------------------------------------------------------ internals

    /// @dev TESTNET STAND-IN. Replace with Durian Entropy on mainnet.
    function _randomSeed(uint256 requestId, uint64 blockNumber) internal view virtual returns (uint256) {
        bytes32 h = blockhash(uint256(blockNumber) + 1);
        if (h == bytes32(0)) {
            // older than 256 blocks: blockhash is unavailable
            return uint256(keccak256(abi.encode(requestId, blockNumber, address(this))));
        }
        return uint256(keccak256(abi.encode(h, requestId)));
    }

    function _rollFish(uint256 r) internal view returns (uint8 tier, uint32 weightGrams) {
        uint256 roll = r % 100;
        for (uint8 t = 0; t < TIERS; t++) {
            if (roll < _threshold[t]) {
                tier = t;
                break;
            }
        }
        uint32 lo = _minWeight[tier];
        uint32 hi = _maxWeight[tier];
        weightGrams = lo + uint32((r >> 8) % (hi - lo));
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }
}
