// SPDX-License-Identifier: MIT
// Seed baseline inspired by standard Solidity ballot/proposal patterns.
// Attribute exact seed source here if adapted from a specific repository/course seed.
pragma solidity ^0.8.21;

contract SimpleVoting {
    struct Proposal {
        string name;
        string description;
        uint256 voteCount;
    }

    address public admin;
    uint256 public votingDeadline;
    uint256 public quorumVotes;
    bool public votingOpen;
    uint256 public totalVotesCast;

    Proposal[] public proposals;
    mapping(address => bool) public hasVoted;

    event ProposalCreated(
        uint256 indexed proposalId,
        string name,
        string description,
        address indexed creator
    );
    event VoteCast(
        address indexed voter,
        uint256 indexed proposalId,
        uint256 newVoteCount
    );
    event VotingClosed(
        address indexed closedBy,
        uint256 closedAt
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin allowed");
        _;
    }

    modifier whenVotingActive() {
        require(votingOpen, "Voting is closed");
        require(block.timestamp <= votingDeadline, "Voting deadline has passed");
        _;
    }

    constructor(
        string[] memory proposalNames,
        string[] memory proposalDescriptions,
        uint256 durationInMinutes,
        uint256 _quorumVotes
    ) {
        require(proposalNames.length == proposalDescriptions.length, "Mismatched proposal arrays");
        require(durationInMinutes > 0, "Duration must be > 0");
        require(_quorumVotes > 0, "Quorum must be > 0");

        admin = msg.sender;
        votingOpen = true;
        votingDeadline = block.timestamp + (durationInMinutes * 1 minutes);
        quorumVotes = _quorumVotes;

        for (uint256 i = 0; i < proposalNames.length; i++) {
            uint256 newId = proposals.length;
            proposals.push(Proposal({
                name: proposalNames[i],
                description: proposalDescriptions[i],
                voteCount: 0
            }));
            emit ProposalCreated(newId, proposalNames[i], proposalDescriptions[i], msg.sender);
        }
    }

    function isVotingActive() external view returns (bool) {
        return votingOpen && block.timestamp <= votingDeadline;
    }

    function quorumReached() external view returns (bool) {
        return totalVotesCast >= quorumVotes;
    }

    function closeVoting() external onlyAdmin {
        require(votingOpen, "Voting already closed");
        votingOpen = false;
        emit VotingClosed(msg.sender, block.timestamp);
    }

    function createProposal(string calldata _name, string calldata _description) external whenVotingActive {
        require(bytes(_name).length > 0, "Proposal name required");
        require(bytes(_description).length > 0, "Proposal description required");

        uint256 newId = proposals.length;
        proposals.push(Proposal({
            name: _name,
            description: _description,
            voteCount: 0
        }));

        emit ProposalCreated(newId, _name, _description, msg.sender);
    }

    function vote(uint256 proposalIndex) external whenVotingActive {
        require(!hasVoted[msg.sender], "Already voted");
        require(proposalIndex < proposals.length, "Invalid proposal");

        hasVoted[msg.sender] = true;
        proposals[proposalIndex].voteCount += 1;
        totalVotesCast += 1;

        emit VoteCast(msg.sender, proposalIndex, proposals[proposalIndex].voteCount);
    }

    function getProposalCount() external view returns (uint256) {
        return proposals.length;
    }
}