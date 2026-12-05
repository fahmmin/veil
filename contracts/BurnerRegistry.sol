// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {AgentAccount} from "./AgentAccount.sol";

/// @title BurnerRegistry: throwaway trading wallets whose record follows their owner, not the wallet.
/// @notice People join a Semaphore group once with an identity commitment. A fresh, unconnected
/// key can then open a trading wallet by showing a zero-knowledge proof that "someone in the group
/// made me". The proof does not say who. It does carry a pseudonym (the Semaphore nullifier for a
/// fixed scope) that is the same for every wallet one identity opens and cannot be traced back to
/// the identity. Each wallet's trading record is counted under that pseudonym, so throwing a
/// wallet away does not throw the record away.
contract BurnerRegistry {
    ISemaphore public immutable semaphore;
    uint256 public immutable groupId;
    address public immutable tradeTarget; // the only contract a burner may call (the swap router)
    /// One fixed scope, so one identity always gets the same nullifier: its pseudonym.
    uint256 public constant SCOPE = uint256(keccak256("ens-backend.burner.v1"));

    uint256 public members;
    string[] private labels; // "b1", "b2", ...
    mapping(bytes32 labelHash => address) public accountOf;
    mapping(bytes32 labelHash => uint256) public pseudonymOf;
    mapping(bytes32 pseudonymLabelHash => uint256) public pseudonymByLabel;
    mapping(uint256 pseudonym => address[]) private wallets;

    event Joined(uint256 identityCommitment);
    event BurnerOpened(string label, address account, uint256 pseudonym);

    error WrongScope();
    error ProofNotForSender();
    error InvalidProof();

    constructor(ISemaphore semaphore_, address tradeTarget_) {
        semaphore = semaphore_;
        tradeTarget = tradeTarget_;
        groupId = semaphore_.createGroup(); // this contract is the group admin
    }

    /// Anyone may join. The larger the group, the less a burner says about who opened it.
    function join(uint256 identityCommitment) external {
        semaphore.addMember(groupId, identityCommitment);
        members += 1;
        emit Joined(identityCommitment);
    }

    /// Open a trading wallet owned by the caller. Call it from a fresh key, not from your main wallet.
    /// @param proof Semaphore proof of group membership with message = the caller's address
    function openBurner(ISemaphore.SemaphoreProof calldata proof, uint256 maxPerCall, uint256 maxPerDay)
        external
        payable
        returns (address account, string memory label)
    {
        if (proof.scope != SCOPE) revert WrongScope();
        if (proof.message != uint256(uint160(msg.sender))) revert ProofNotForSender(); // a copied proof is useless to anyone else
        if (!semaphore.verifyProof(groupId, proof)) revert InvalidProof();

        label = string.concat("b", Strings.toString(labels.length + 1));
        bytes32 id = keccak256(bytes(label));
        address[] memory targets = new address[](1);
        targets[0] = tradeTarget;
        account = address(new AgentAccount{value: msg.value}(msg.sender, address(this), id, msg.sender, maxPerCall, maxPerDay, targets));

        labels.push(label);
        accountOf[id] = account;
        pseudonymOf[id] = proof.nullifier;
        pseudonymByLabel[keccak256(bytes(pseudonymLabel(proof.nullifier)))] = proof.nullifier;
        wallets[proof.nullifier].push(account);
        emit BurnerOpened(label, account, proof.nullifier);
    }

    // ---- Read by the ENS resolver

    /// The pseudonym as a name label: 0x + its low 20 bytes in hex (a full nullifier is too long for a label).
    function pseudonymLabel(uint256 pseudonym) public pure returns (string memory) {
        return Strings.toHexString(uint256(uint160(pseudonym)), 20);
    }

    function list() external view returns (string memory out) {
        for (uint256 i = 0; i < labels.length; i++) {
            out = i == 0 ? labels[i] : string.concat(out, ",", labels[i]);
        }
    }

    /// Everything the wallets behind one pseudonym have done, added up.
    function record(uint256 pseudonym) external view returns (uint256 walletCount, uint256 calls, uint256 volume) {
        address[] storage w = wallets[pseudonym];
        walletCount = w.length;
        for (uint256 i = 0; i < walletCount; i++) {
            calls += AgentAccount(payable(w[i])).calls();
            volume += AgentAccount(payable(w[i])).volume();
        }
    }
}
