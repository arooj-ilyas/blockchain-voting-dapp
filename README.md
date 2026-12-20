# Decentralized Proposal Voting DApp

A full-stack Ethereum decentralized application (DApp) for creating, managing, and voting on governance proposals, built with **Solidity**, **Truffle**, **Ganache**, **Web3.js**, and **React**.

## Seed Attribution & Modifications

- **Baseline Seed:** Adapted from standard Solidity ballot/proposal patterns (initial proposal array, one-vote-per-address tracking, and Truffle/Web3 wiring).
- **Modification 1 — Dynamic Proposal Creation:** Added `createProposal(string _name, string _description)` with non-empty validation on-chain.
- **Modification 2 — Voting Deadline & Poll State Control:** Added `admin`, `votingDeadline`, `votingOpen`, `whenVotingActive`, and `closeVoting()`.
- **Modification 3 — Account Switcher & Standings Indicator:** Added a Ganache account dropdown in React along with leader, tie, and winner calculation.
- **Modification 4 — Solidity Events & Activity Log:** Emitted `ProposalCreated`, `VoteCast`, and `VotingClosed` events and rendered a block-indexed audit feed via `getPastEvents`.
- **Modification 5 — Proposal Descriptions & Quorum Threshold:** Added proposal descriptions and enforced a deployment-configured `quorumVotes` threshold (`totalVotesCast`, `quorumReached`).
- **Modification 6 — Friendly Revert Decoding:** Added client-side error parsing to surface clear, readable alerts for on-chain `require` reverts.

## Project Structure

```text
blockchain-voting-dapp/
├── contracts/
│   └── SimpleVoting.sol
├── migrations/
│   └── 2_deploy_voting.js
├── client/
│   └── src/
│       ├── App.js
│       └── SimpleVoting.json
├── .nvmrc
├── versions.md
└── README.md
```

## Toolchain & Versions

Locked to the versions documented in `versions.md` (Solidity `v0.8.21`, Truffle `v5.11.5`, Ganache `v7.9.2`, Web3.js `v1.10.0`, Node.js `v18.20.8`, npm `10.8.2`)[cite: 3].

## Setup & Local Execution

1. **Start Ganache (Terminal 1):**

   ```bash
   nvm use
   ganache
   ```

2. **Compile, migrate, and sync the contract artifact (Terminal 2):**

   ```bash
   nvm use
   truffle compile
   truffle migrate --reset
   cp build/contracts/SimpleVoting.json client/src/SimpleVoting.json
   ```

3. **Run the React front-end:**

   ```bash
   cd client
   npm install
   npm start
   ```

   Open `http://localhost:3000` in your browser.
