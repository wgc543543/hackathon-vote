import React, { useState, useEffect, useMemo } from 'https://esm.sh/react@18.3.1?dev';
import { createRoot } from 'https://esm.sh/react-dom@18.3.1/client?dev';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getFirestore, collection, query, onSnapshot, doc, setDoc } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

// --- CONFIGURATION ---
// 1. Replace with your Firebase Config from the Firebase Console
const firebaseConfig = {
    apiKey: "AIzaSyBN6hrdpYWq_HeTMvYpljgrcNqom5wUBx4",
    authDomain: "promethean-hackathon-vote-2025.firebaseapp.com",
    projectId: "promethean-hackathon-vote-2025",
    storageBucket: "promethean-hackathon-vote-2025.firebasestorage.app",
    messagingSenderId: "840889179522",
    appId: "1:840889179522:web:cf0ab17e9919f777edc39b"
};

// 2. The Judges (Guest Judge Removed)
const JUDGES = ["Lance", "Paul", "Andrew", "Rachel"];

// 3. The Teams (Replace with actual 13 teams)
const TEAMS = [
    "Instant Insight - Classroom activity widget",
    "Instant Capture widget",
    "Orchestration assistant for widgets",
    "Lens - ActivSuite app",
    "ActivSuite QA Partner - AI Automation test tool",
    "Class Pulse - Feel the Learning Beat",
    "Voice - Controlled activity widgets",
    "Kivo - Making device management effortless",
    "Device help and health app",
    "Explain Everything AI Summary",
    "Magic Ink (Sketch-to-Simulation)",
    "Smart - Enhancement of In-Class Content",
    "AI Case Extension",
    "AI-powered bug video summarization"
];

// --- APP CODE ---

// Initialize Firebase
let app, db, auth;
try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
} catch (e) {
    console.error("Firebase not configured. Please add config.");
}

const App = () => {
    const [user, setUser] = useState(null);
    const [currentJudge, setCurrentJudge] = useState("");
    const [view, setView] = useState("login"); // login, scoring, leaderboard
    const [selectedTeam, setSelectedTeam] = useState("");
    const [scores, setScores] = useState([]);
    const [loading, setLoading] = useState(false);

    // NEW: State for sorting
    const [sortType, setSortType] = useState("total"); // 'total', 'biz', 'ai'

    // Scoring State
    const [formData, setFormData] = useState({
        businessValue: 5,
        aiInnovation: 5,
        completion: 5,
        technical: 5,
        teamwork: 5,
        comment: ""
    });

    // Auth & Data Listener
    useEffect(() => {
        if (!auth) return;
        signInAnonymously(auth).catch(console.error);

        const unsubAuth = onAuthStateChanged(auth, (u) => setUser(u));

        // Listen to real-time scores
        const q = query(collection(db, "hackathon_scores"));
        const unsubDb = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setScores(data);
        });

        return () => {
            unsubAuth();
            unsubDb();
        };
    }, []);

    // Submit Score
    const handleSubmit = async () => {
        if (!selectedTeam || !currentJudge) return;
        setLoading(true);

        try {
            // Calculate weighted score for reference
            const weightedScore = (
                (formData.businessValue * 0.3) +
                (formData.aiInnovation * 0.3) +
                (formData.completion * 0.2) +
                (formData.technical * 0.1) +
                (formData.teamwork * 0.1)
            ).toFixed(2);

            // Save to Firestore (Overwrite if judge already scored this team, or add new)
            const scoreId = `${currentJudge}-${selectedTeam.replace(/\s+/g, '')}`;
            await setDoc(doc(db, "hackathon_scores", scoreId), {
                judge: currentJudge,
                team: selectedTeam,
                criteria: formData,
                totalWeighted: parseFloat(weightedScore),
                timestamp: new Date().toISOString()
            });

            alert(`Score submitted for ${selectedTeam}!`);
            setSelectedTeam("");
            setFormData({ businessValue: 5, aiInnovation: 5, completion: 5, technical: 5, teamwork: 5, comment: "" });
        } catch (error) {
            console.error("Error adding score: ", error);
            alert("Error submitting score. Check console.");
        }
        setLoading(false);
    };

    // Calculate Leaderboard with Breakdown & Sorting
    const leaderboard = useMemo(() => {
        const teamStats = {};

        TEAMS.forEach(team => {
            teamStats[team] = {
                totalWeighted: 0,
                bizTotal: 0,
                aiTotal: 0,
                count: 0,
                scores: []
            };
        });

        scores.forEach(s => {
            if (teamStats[s.team]) {
                teamStats[s.team].totalWeighted += s.totalWeighted;
                teamStats[s.team].bizTotal += s.criteria.businessValue;
                teamStats[s.team].aiTotal += s.criteria.aiInnovation;
                teamStats[s.team].count += 1;
                teamStats[s.team].scores.push(s);
            }
        });

        const processedTeams = Object.keys(teamStats)
            .map(team => {
                const stats = teamStats[team];
                const count = stats.count > 0 ? stats.count : 1;
                return {
                    team,
                    average: stats.count > 0 ? (stats.totalWeighted / count).toFixed(2) : "0.00",
                    bizAvg: stats.count > 0 ? (stats.bizTotal / count).toFixed(1) : "0.0",
                    aiAvg: stats.count > 0 ? (stats.aiTotal / count).toFixed(1) : "0.0",
                    count: stats.count
                };
            });

        // Sorting Logic based on sortType state
        return processedTeams.sort((a, b) => {
            if (sortType === 'biz') {
                return parseFloat(b.bizAvg) - parseFloat(a.bizAvg);
            } else if (sortType === 'ai') {
                return parseFloat(b.aiAvg) - parseFloat(a.aiAvg);
            } else {
                // Default: Total Weighted Score
                return parseFloat(b.average) - parseFloat(a.average);
            }
        });
    }, [scores, sortType]); // Re-calc when scores or sortType changes

    // Helper component for clickable table headers
    const SortableHeader = ({ label, type, colorClass, align = "center" }) => (
        <div
            onClick={() => setSortType(type)}
            className={`col-span-2 text-${align} ${colorClass} cursor-pointer hover:brightness-125 transition-all select-none flex items-center justify-${align === "right" ? "end" : "center"} gap-1`}
        >
            {label}
            {sortType === type && <span className="text-xs">↓</span>}
            {sortType !== type && <span className="w-3"></span>} {/* spacer to prevent jumping */}
        </div>
    );

    // --- RENDER HELPERS ---

    if (!firebaseConfig.apiKey || firebaseConfig.apiKey === "YOUR_API_KEY_HERE") {
        return (
            <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center p-4">
                <div className="max-w-md text-center">
                    <h1 className="text-2xl font-bold text-red-500 mb-4">Firebase Config Missing</h1>
                    <p>Please edit the code and add your Firebase configuration object at the top.</p>
                </div>
            </div>
        );
    }

    // --- LOGIN VIEW ---
    if (view === "login") {
        return (
            <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4">
                <div className="w-full max-w-md bg-slate-800 p-8 rounded-xl shadow-2xl border border-slate-700">
                    <div className="flex justify-center mb-6">
                        <div className="bg-orange-500 p-3 rounded-full text-white text-xl font-bold">
                            ★
                        </div>
                    </div>
                    <h1 className="text-3xl font-bold text-center mb-2">Promethean AI Hackathon</h1>
                    <p className="text-slate-400 text-center mb-8">Judge Portal</p>

                    <div className="space-y-4">
                        <label className="block text-sm font-medium text-slate-300">Select your name</label>
                        <select
                            className="w-full bg-slate-700 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-orange-500 outline-none"
                            value={currentJudge}
                            onChange={(e) => setCurrentJudge(e.target.value)}
                        >
                            <option value="">-- Select Judge --</option>
                            {JUDGES.map(j => <option key={j} value={j}>{j}</option>)}
                        </select>

                        <button
                            disabled={!currentJudge}
                            onClick={() => setView("scoring")}
                            className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg transition-all transform active:scale-95"
                        >
                            Start Judging
                        </button>

                        <button
                            onClick={() => setView("leaderboard")}
                            className="w-full bg-transparent border border-slate-600 text-slate-300 hover:bg-slate-700 py-3 rounded-lg transition-all"
                        >
                            View Leaderboard Only
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // --- LEADERBOARD VIEW ---
    if (view === "leaderboard") {
        return (
            <div className="min-h-screen bg-slate-900 text-white p-4">
                <div className="max-w-4xl mx-auto">
                    <div className="flex justify-between items-center mb-8">
                        <h1 className="text-3xl font-bold flex items-center gap-2">
                            <span className="text-yellow-400">🏆</span> Live Leaderboard
                        </h1>
                        <button
                            onClick={() => setView(currentJudge ? "scoring" : "login")}
                            className="bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg"
                        >
                            Back
                        </button>
                    </div>

                    <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-2xl">
                        {/* Table Header with Sort Buttons */}
                        <div className="grid grid-cols-12 bg-slate-700/80 p-4 text-xs font-bold text-slate-300 uppercase tracking-wider items-center border-b border-slate-600">
                            <div className="col-span-1 text-center">#</div>
                            <div className="col-span-5 pl-2">Team</div>

                            <SortableHeader label="Biz/Strat" type="biz" colorClass="text-yellow-400" />
                            <SortableHeader label="AI/Tech" type="ai" colorClass="text-blue-400" />
                            <SortableHeader label="Total" type="total" colorClass="text-orange-400" align="right" />
                        </div>

                        <div className="divide-y divide-slate-700">
                            {leaderboard.map((item, index) => (
                                <div key={item.team} className="grid grid-cols-12 p-4 items-center hover:bg-slate-700/30 transition-colors">
                                    <div className="col-span-1 flex justify-center">
                                        <div className={`w-8 h-8 flex items-center justify-center rounded-full font-bold shadow-md ${
                                            // Highlight rank #1 based on current sort
                                            index === 0 ? (sortType === 'total' ? 'bg-orange-500 text-white' : sortType === 'biz' ? 'bg-yellow-500 text-black' : 'bg-blue-500 text-white')
                                                : index === 1 ? 'bg-gray-400 text-black'
                                                    : index === 2 ? 'bg-orange-800/50 text-orange-200'
                                                        : 'bg-slate-700 text-slate-400'
                                            }`}>
                                            {index + 1}
                                        </div>
                                    </div>
                                    <div className="col-span-5 pl-2">
                                        <h3 className="font-bold text-lg truncate pr-4">{item.team}</h3>
                                        <p className="text-xs text-slate-500">{item.count} scores</p>
                                    </div>

                                    {/* Scores - Highlight the active sort column */}
                                    <div className={`col-span-2 text-center font-mono font-medium transition-all ${sortType === 'biz' ? 'text-yellow-300 text-xl' : 'text-yellow-100/50'}`}>
                                        {item.bizAvg}
                                    </div>
                                    <div className={`col-span-2 text-center font-mono font-medium transition-all ${sortType === 'ai' ? 'text-blue-300 text-xl' : 'text-blue-100/50'}`}>
                                        {item.aiAvg}
                                    </div>
                                    <div className={`col-span-2 text-right transition-all`}>
                                        <div className={`font-bold font-mono ${sortType === 'total' ? 'text-orange-400 text-2xl' : 'text-orange-400/70 text-lg'}`}>
                                            {item.average}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="mt-6 flex gap-6 text-sm text-slate-400 justify-end bg-slate-800/50 p-3 rounded-lg inline-flex float-right">
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-yellow-400"></span> Click 'Biz/Strat' to see Strategic Fit winner
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-blue-400"></span> Click 'AI/Tech' to see Innovation winner
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // --- SCORING VIEW ---
    return (
        <div className="min-h-screen bg-slate-900 text-white pb-20">
            {/* Header */}
            <div className="bg-slate-800 border-b border-slate-700 sticky top-0 z-10 p-4 shadow-lg">
                <div className="max-w-2xl mx-auto flex justify-between items-center">
                    <div>
                        <div className="text-xs text-slate-400">Judging as</div>
                        <div className="font-bold text-orange-400">{currentJudge}</div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => setView("leaderboard")} className="p-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors">
                            📊
                        </button>
                        <button onClick={() => setView("login")} className="p-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors">
                            Log Out
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-2xl mx-auto p-4 space-y-6">

                {/* Team Selector */}
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
                    <label className="block text-sm font-medium text-slate-300 mb-2">Select Team to Score</label>
                    <select
                        className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-orange-500 outline-none text-lg"
                        value={selectedTeam}
                        onChange={(e) => setSelectedTeam(e.target.value)}
                    >
                        <option value="">-- Choose a Team --</option>
                        {TEAMS.map(t => {
                            const isScored = scores.some(s => s.judge === currentJudge && s.team === t);
                            return <option key={t} value={t}>{isScored ? "✅ " : ""}{t}</option>;
                        })}
                    </select>
                </div>

                {selectedTeam && (
                    <div className="space-y-6 animate-fade-in">
                        {/* Criteria 1 */}
                        <ScoreCard
                            title="Business Value & Strategic Fit"
                            weight="30%"
                            icon="💡"
                            value={formData.businessValue}
                            desc="Solves a real pain point? Aligns with 'Front-of-Class' strategy?"
                            onChange={(v) => setFormData({ ...formData, businessValue: v })}
                        />

                        {/* Criteria 2 */}
                        <ScoreCard
                            title="AI Innovation"
                            weight="30%"
                            icon="🤖"
                            value={formData.aiInnovation}
                            desc="Is the AI usage novel, clever, and crucial to the idea?"
                            onChange={(v) => setFormData({ ...formData, aiInnovation: v })}
                        />

                        {/* Criteria 3 */}
                        <ScoreCard
                            title="Project Completion"
                            weight="20%"
                            icon="✅"
                            value={formData.completion}
                            desc="How complete and usable is the demo?"
                            onChange={(v) => setFormData({ ...formData, completion: v })}
                        />

                        {/* Criteria 4 */}
                        <ScoreCard
                            title="Technical Implementation"
                            weight="10%"
                            icon="🛠️"
                            value={formData.technical}
                            desc="Architecture, difficulty, and robustness."
                            onChange={(v) => setFormData({ ...formData, technical: v })}
                        />

                        {/* Criteria 5 */}
                        <ScoreCard
                            title="Teamwork & Presentation"
                            weight="10%"
                            icon="🧑‍🤝‍🧑"
                            value={formData.teamwork}
                            desc="Collaboration and on-stage pitch quality."
                            onChange={(v) => setFormData({ ...formData, teamwork: v })}
                        />

                        {/* Comments */}
                        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
                            <label className="block font-bold text-slate-200 mb-2">Comments (Optional)</label>
                            <textarea
                                className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-orange-500 h-24"
                                placeholder="Private notes for the team..."
                                value={formData.comment}
                                onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
                            />
                        </div>

                        {/* Submit Button */}
                        <button
                            onClick={handleSubmit}
                            disabled={loading}
                            className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-4 rounded-xl text-xl shadow-lg transition-all transform active:scale-95 disabled:opacity-50"
                        >
                            {loading ? "Submitting..." : "Submit Score"}
                        </button>
                    </div>
                )}

                {!selectedTeam && (
                    <div className="text-center text-slate-500 py-10">
                        Select a team above to start grading.
                    </div>
                )}
            </div>
        </div>
    );
};

// Sub-component for Score Sliders
const ScoreCard = ({ title, weight, icon, value, desc, onChange }) => (
    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 transition-transform hover:scale-[1.01]">
        <div className="flex justify-between items-start mb-4">
            <div className="flex gap-3">
                <div className="mt-1 text-xl">{icon}</div>
                <div>
                    <h3 className="font-bold text-lg text-slate-100">{title}</h3>
                    <p className="text-xs text-slate-400">{desc}</p>
                </div>
            </div>
            <div className="bg-slate-700 px-2 py-1 rounded text-xs font-mono text-orange-300 h-fit">
                Weight: {weight}
            </div>
        </div>

        <div className="flex items-center gap-4">
            <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={value}
                onChange={(e) => onChange(parseInt(e.target.value))}
                className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-orange-500 hover:accent-orange-400"
            />
            <div className="w-12 text-center font-bold text-2xl text-white">
                {value}
            </div>
        </div>
        <div className="flex justify-between text-xs text-slate-500 mt-2 px-1">
            <span>1 (Poor)</span>
            <span>10 (Excellent)</span>
        </div>
    </div>
);

const rootElement = document.getElementById('root');
if (rootElement) {
    const root = createRoot(rootElement);
    root.render(
        <React.StrictMode>
            <App />
        </React.StrictMode>
    );
}
