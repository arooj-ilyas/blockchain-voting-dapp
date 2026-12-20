const SimpleVoting = artifacts.require("SimpleVoting");

module.exports = function (deployer) {
  const initialProposals = [
    "Proposal A: Expand Community Grant Pool",
    "Proposal B: Bi-Weekly Governance Calls",
    "Proposal C: Standardize Proposal Quorum",
  ];
  const initialDescriptions = [
    "Allocate additional treasury funds toward open-source builder grants.",
    "Establish regular community syncs to review active proposals and roadmaps.",
    "Define minimum participation requirements before finalising governance actions.",
  ];
  const durationInMinutes = 60;
  const quorumVotes = 2;

  deployer.deploy(
    SimpleVoting,
    initialProposals,
    initialDescriptions,
    durationInMinutes,
    quorumVotes,
  );
};
