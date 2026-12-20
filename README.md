# Decentralized Proposal Voting DApp

A full-stack Ethereum decentralized application (DApp) for creating, managing, and voting on governance proposals, built with **Solidity**, **Truffle**, **Ganache**, **Web3.js**, and **React**.

## Seed Attribution & Project Scope

- **Baseline Seed:** Adapted from standard Solidity ballot/proposal voting patterns (fixed initial proposals, single vote per address, and basic Truffle/Web3 wiring).
- **Major Modifications (6):**
  1. **Dynamic Proposal Creation (`createProposal`):** Added on-chain proposal creation after deployment with non-empty input validation.
  2. **Voting Deadline & Poll State Control:** Added an admin-controlled `closeVoting()` function, deployment-configurable `votingDeadline`, and `whenVotingActive` enforcement on state-changing calls.
  3. **Ganache Account Switcher & Standings Indicator:** Added a front-end account selector to test multi-voter flows and dynamic leader/tie/winner computation.
  4. **Solidity Events & On-Chain Activity Feed:** Emitted `ProposalCreated`, `VoteCast`, and `VotingClosed` events and rendered a real-time block-indexed audit log in React.
  5. **Proposal Descriptions & Quorum Threshold:** Extended `Proposal` structs with descriptions and enforced a deployment-configured `quorumVotes` participation threshold (`totalVotesCast` / `quorumReached`).
  6. **Friendly Revert & Error Decoding:** Implemented front-end revert parsing to surface clear, human-readable messages for on-chain `require` failures.

## Project Structure

- `contracts/SimpleVoting.sol` — Core governance smart contract
- `migrations/2_deploy_voting.js` — Truffle deployment script with initial proposals, duration, and quorum
- `client/` — React front-end connected to local Ganache (`http://127.0.0.1:8545`) via Web3.js
- `versions.md` & `.nvmrc` — Locked runtime and toolchain versions

## How to Run Locally

1. **Select Node 18 and start local Ganache (Terminal 1):**
   ```bash
   nvm use
   ganache
   ```
