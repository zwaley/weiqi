class GoGame {
    constructor() {
        this.boardSize = 19;
        this.board = [];
        this.currentPlayer = 'black'; // 'black' or 'white'
        this.gameHistory = [];
        this.capturedStones = { black: 0, white: 0 };
        this.lastMove = null;
        this.gameEnded = false;
        this.difficulty = 'medium';
        this.passCount = 0;
        this.koPosition = null; // 打劫位置
        
        this.initializeBoard();
        this.setupEventListeners();
        this.renderBoard();
        this.updateUI();
        
        // 添加窗口大小变化监听器
        window.addEventListener('resize', () => {
            this.renderBoard();
        });
    }
    

    
    // 分析边部控制

    

    
    initializeBoard() {
        this.board = [];
        for (let i = 0; i < this.boardSize; i++) {
            this.board[i] = [];
            for (let j = 0; j < this.boardSize; j++) {
                this.board[i][j] = null;
            }
        }
    }
    
    setupEventListeners() {
        document.getElementById('newGame').addEventListener('click', () => this.newGame());
        document.getElementById('passMove').addEventListener('click', () => this.passMove());
        document.getElementById('undoMove').addEventListener('click', () => this.undoMove());
        document.getElementById('difficulty').addEventListener('change', (e) => {
            this.difficulty = e.target.value;
        });
    }
    
    renderBoard() {
        const boardElement = document.getElementById('gameBoard');
        boardElement.innerHTML = '';
        
        // 创建棋盘线条
        this.createBoardLines(boardElement);
        
        // 创建交叉点
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                const intersection = document.createElement('div');
                intersection.className = 'intersection';
                intersection.dataset.row = row;
                intersection.dataset.col = col;
                
                // 计算交叉点位置（在线的交叉处）
                const boardSize = this.getBoardSize();
                const margin = boardSize * 0.042; // 边距比例
                const cellSize = (boardSize - 2 * margin) / (this.boardSize - 1);
                const x = margin + col * cellSize;
                const y = margin + row * cellSize;
                
                intersection.style.left = x + 'px';
                intersection.style.top = y + 'px';
                
                // 添加星位标记
                if (this.isStarPoint(row, col)) {
                    intersection.classList.add('star-point');
                }
                
                intersection.addEventListener('click', () => this.handleIntersectionClick(row, col));
                boardElement.appendChild(intersection);
                
                // 如果该位置有棋子，渲染棋子
                if (this.board[row][col]) {
                    this.renderStone(intersection, this.board[row][col], row, col);
                }
            }
        }
    }
    
    getBoardSize() {
        // 根据屏幕宽度返回合适的棋盘大小
        if (window.innerWidth <= 480) {
            return 300;
        } else if (window.innerWidth <= 768) {
            return 380;
        } else {
            return 480;
        }
    }
    
    createBoardLines(boardElement) {
        const linesContainer = document.createElement('div');
        linesContainer.className = 'board-lines';
        
        const boardSize = this.getBoardSize();
        const margin = boardSize * 0.042;
        const cellSize = (boardSize - 2 * margin) / (this.boardSize - 1);
        
        // 创建水平线
        for (let i = 0; i < this.boardSize; i++) {
            const line = document.createElement('div');
            line.className = 'board-line horizontal';
            const y = margin + i * cellSize;
            line.style.top = y + 'px';
            line.style.left = margin + 'px';
            line.style.width = (boardSize - 2 * margin) + 'px';
            linesContainer.appendChild(line);
        }
        
        // 创建垂直线
        for (let i = 0; i < this.boardSize; i++) {
            const line = document.createElement('div');
            line.className = 'board-line vertical';
            const x = margin + i * cellSize;
            line.style.left = x + 'px';
            line.style.top = margin + 'px';
            line.style.height = (boardSize - 2 * margin) + 'px';
            linesContainer.appendChild(line);
        }
        
        boardElement.appendChild(linesContainer);
    }
    
    isStarPoint(row, col) {
        const starPoints = [
            [3, 3], [3, 9], [3, 15],
            [9, 3], [9, 9], [9, 15],
            [15, 3], [15, 9], [15, 15]
        ];
        return starPoints.some(([r, c]) => r === row && c === col);
    }
    
    renderStone(intersection, color, row, col) {
        const stone = document.createElement('div');
        stone.className = `stone ${color}`;
        
        if (this.lastMove && this.lastMove.row === row && this.lastMove.col === col) {
            stone.classList.add('last-move');
        }
        
        stone.classList.add('placing');
        intersection.appendChild(stone);
    }
    
    handleIntersectionClick(row, col) {
        if (this.gameEnded || this.board[row][col] !== null) {
            return;
        }
        
        if (this.currentPlayer === 'white') {
            return; // AI回合，玩家不能下棋
        }
        
        this.makeMove(row, col, this.currentPlayer);
    }
    
    makeMove(row, col, player) {
        // 检查是否是打劫禁止位置
        if (this.koPosition && this.koPosition.row === row && this.koPosition.col === col) {
            this.showMessage('打劫规则：不能立即回提！');
            return false;
        }
        
        // 保存游戏状态用于悔棋
        this.saveGameState();
        
        // 放置棋子
        this.board[row][col] = player;
        this.lastMove = { row, col, player };
        this.passCount = 0;
        
        // 检查并移除被提的棋子
        const capturedGroups = this.checkCaptures(row, col, player);
        
        // 检查是否是自杀手（在没有提子的情况下）
        if (capturedGroups.length === 0 && !this.hasLiberties(row, col)) {
            this.board[row][col] = null;
            this.showMessage('不能自杀！');
            return false;
        }
        
        // 重置打劫位置
        this.koPosition = null;
        
        // 移除被提的棋子并检查打劫
        let totalCaptured = 0;
        capturedGroups.forEach(group => {
            group.forEach(([r, c]) => {
                this.board[r][c] = null;
                this.capturedStones[player]++;
                totalCaptured++;
            });
        });
        
        // 检查是否形成打劫（提了一个子，且自己的棋子群只有一个子且只有一口气）
        if (totalCaptured === 1 && capturedGroups.length === 1) {
            const myGroup = this.getGroup(row, col);
            if (myGroup.length === 1 && this.groupHasLiberties(myGroup)) {
                const liberties = this.getGroupLiberties(myGroup);
                if (liberties.length === 1) {
                    // 这是一个打劫情况，记录被提子的位置为禁止位置
                    const [capturedRow, capturedCol] = capturedGroups[0][0];
                    this.koPosition = { row: capturedRow, col: capturedCol };
                }
            }
        }
        
        // 切换玩家
        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        
        // 重新渲染棋盘和更新UI
        this.renderBoard();
        this.updateUI();
        
        // 如果是AI回合，延迟执行AI移动
        if (this.currentPlayer === 'white' && !this.gameEnded) {
            setTimeout(() => this.makeAIMove(), 500);
        }
        
        return true;
    }
    
    checkCaptures(row, col, player) {
        const opponent = player === 'black' ? 'white' : 'black';
        const capturedGroups = [];
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        
        // 检查相邻的对手棋子群
        directions.forEach(([dr, dc]) => {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (this.isValidPosition(newRow, newCol) && 
                this.board[newRow][newCol] === opponent) {
                
                const group = this.getGroup(newRow, newCol);
                if (!this.groupHasLiberties(group)) {
                    capturedGroups.push(group);
                }
            }
        });
        
        return capturedGroups;
    }
    
    getGroup(row, col) {
        const color = this.board[row][col];
        const group = [];
        const visited = new Set();
        const stack = [[row, col]];
        
        while (stack.length > 0) {
            const [r, c] = stack.pop();
            const key = `${r},${c}`;
            
            if (visited.has(key)) continue;
            visited.add(key);
            group.push([r, c]);
            
            const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            directions.forEach(([dr, dc]) => {
                const newRow = r + dr;
                const newCol = c + dc;
                
                if (this.isValidPosition(newRow, newCol) && 
                    this.board[newRow][newCol] === color &&
                    !visited.has(`${newRow},${newCol}`)) {
                    stack.push([newRow, newCol]);
                }
            });
        }
        
        return group;
    }
    
    groupHasLiberties(group) {
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        
        for (const [row, col] of group) {
            for (const [dr, dc] of directions) {
                const newRow = row + dr;
                const newCol = col + dc;
                
                if (this.isValidPosition(newRow, newCol) && 
                    this.board[newRow][newCol] === null) {
                    return true;
                }
            }
        }
        
        return false;
    }
    
    getGroupLiberties(group) {
        const liberties = new Set();
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        
        for (const [row, col] of group) {
            for (const [dr, dc] of directions) {
                const newRow = row + dr;
                const newCol = col + dc;
                
                if (this.isValidPosition(newRow, newCol) && 
                    this.board[newRow][newCol] === null) {
                    liberties.add(`${newRow},${newCol}`);
                }
            }
        }
        
        return Array.from(liberties).map(pos => {
            const [row, col] = pos.split(',').map(Number);
            return [row, col];
        });
    }
    
    hasLiberties(row, col) {
        const group = this.getGroup(row, col);
        return this.groupHasLiberties(group);
    }
    
    isValidPosition(row, col) {
        return row >= 0 && row < this.boardSize && col >= 0 && col < this.boardSize;
    }
    
    makeAIMove() {
        if (this.gameEnded || this.currentPlayer !== 'white') {
            return;
        }
        
        const move = this.getAIMove();
        
        if (move) {
            this.makeMove(move.row, move.col, 'white');
        } else {
            this.passMove();
        }
    }
    
    getAIMove() {
        const moves = this.getValidMoves();
        if (moves.length === 0) {
            return null;
        }
        
        switch (this.difficulty) {
            case 'easy':
                return this.getRandomMove(moves);
            case 'medium':
                return this.getMediumMove(moves);
            case 'hard':
                return this.getHardMove(moves);
            default:
                return this.getRandomMove(moves);
        }
    }
    
    getValidMoves() {
        const moves = [];
        
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (this.board[row][col] === null && this.isValidMove(row, col, 'white')) {
                    moves.push({ row, col });
                }
            }
        }
        
        return moves;
    }
    
    isValidMove(row, col, player) {
        // 位置必须为空
        if (this.board[row][col] !== null) {
            return false;
        }
        
        // 临时放置棋子
        this.board[row][col] = player;
        
        // 检查是否有提子
        const capturedGroups = this.checkCaptures(row, col, player);
        
        // 检查是否自杀（在没有提子的情况下，自己的棋子群不能没有气）
        let isValid = true;
        if (capturedGroups.length === 0) {
            // 没有提子的情况下，检查自己的棋子群是否有气
            const myGroup = this.getGroup(row, col);
            if (!this.groupHasLiberties(myGroup)) {
                isValid = false; // 自杀手，不允许
            }
        }
        
        // 恢复棋盘
        this.board[row][col] = null;
        
        return isValid;
    }
    
    getRandomMove(moves) {
        return moves[Math.floor(Math.random() * moves.length)];
    }
    
    getMediumMove(moves) {
        // 中等难度：使用简化的评估函数
        const totalStones = this.getTotalStones();
        
        // 开局阶段优先占角
        if (totalStones < 10) {
            const cornerMoves = moves.filter(move => 
                (move.row <= 3 || move.row >= 15) && (move.col <= 3 || move.col >= 15)
            );
            if (cornerMoves.length > 0) {
                return this.getRandomMove(cornerMoves);
            }
        }
        
        // 寻找最佳落子点
        let bestMove = null;
        let bestScore = -Infinity;
        
        for (const move of moves) {
            let score = 0;
            
            // 基础位置价值
            if ((move.row <= 3 || move.row >= 15) && (move.col <= 3 || move.col >= 15)) {
                score += 30; // 角部
            } else if (move.row <= 3 || move.row >= 15 || move.col <= 3 || move.col >= 15) {
                score += 20; // 边部
            } else {
                score += 10; // 中央
            }
            
            // 检查能否提子
            this.board[move.row][move.col] = 'white';
            const capturedGroups = this.checkCaptures(move.row, move.col, 'white');
            score += capturedGroups.reduce((sum, group) => sum + group.length, 0) * 50;
            
            // 检查连接性
            const directions = [[-1,0], [1,0], [0,-1], [0,1]];
            let connections = 0;
            directions.forEach(([dr, dc]) => {
                const newRow = move.row + dr, newCol = move.col + dc;
                if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === 'white') {
                    connections++;
                }
            });
            score += connections * 15;
            
            this.board[move.row][move.col] = null;
            
            if (score > bestScore) {
                bestScore = score;
                bestMove = move;
            }
        }
        
        return bestMove || this.getRandomMove(moves);
    }
    
    getHardMove(moves) {
        // 困难难度：使用实用的围棋AI算法
        const totalStones = this.getTotalStones();
        
        // 1. 紧急情况：提子和救子
        for (const move of moves) {
            this.board[move.row][move.col] = 'white';
            
            // 检查能否提子
            const capturedGroups = this.checkCaptures(move.row, move.col, 'white');
            const capturedStones = capturedGroups.reduce((sum, group) => sum + group.length, 0);
            if (capturedStones >= 3) {
                this.board[move.row][move.col] = null;
                return move;
            }
            
            // 检查能否救子
            if (this.canSaveGroup(move.row, move.col, 'white')) {
                this.board[move.row][move.col] = null;
                return move;
            }
            
            this.board[move.row][move.col] = null;
        }
        
        // 2. 开局定式（前20手）
        if (totalStones < 20) {
            const openingMove = this.getSmartOpeningMove(moves);
            if (openingMove) return openingMove;
        }
        
        // 3. 使用简化的评估函数
        return this.getBestMoveByEvaluation(moves);
    }
    
    // 智能开局着法
    getSmartOpeningMove(moves) {
        const totalStones = this.getTotalStones();
        
        // 第一手：占角
        if (totalStones === 0) {
            const corners = [
                {row: 3, col: 3},   // 小目
                {row: 3, col: 15},  // 小目
                {row: 15, col: 3},  // 小目
                {row: 15, col: 15}  // 小目
            ];
            for (const corner of corners) {
                if (this.board[corner.row][corner.col] === null) {
                    return corner;
                }
            }
        }
        
        // 第二手：对角占角
        if (totalStones === 1) {
            if (this.board[3][3] !== null) return {row: 15, col: 15};
            if (this.board[3][15] !== null) return {row: 15, col: 3};
            if (this.board[15][3] !== null) return {row: 3, col: 15};
            if (this.board[15][15] !== null) return {row: 3, col: 3};
        }
        
        // 后续手：挂角或守角
        if (totalStones < 8) {
            // 寻找可以挂角的位置
            const hangMoves = this.getHangCornerMoves(moves);
            if (hangMoves.length > 0) {
                return hangMoves[0];
            }
        }
        
        // 拆边
        if (totalStones < 16) {
            const extensionMoves = this.getExtensionMoves(moves);
            if (extensionMoves.length > 0) {
                return extensionMoves[0];
            }
        }
        
        return null;
    }
    
    // 获取挂角着法
    getHangCornerMoves(moves) {
        const hangMoves = [];
        
        // 检查每个角部是否有对方棋子，如果有则考虑挂角
        const corners = [
            {corner: [3, 3], hangs: [[5, 3], [3, 5], [5, 5]]},
            {corner: [3, 15], hangs: [[5, 15], [3, 13], [5, 13]]},
            {corner: [15, 3], hangs: [[13, 3], [15, 5], [13, 5]]},
            {corner: [15, 15], hangs: [[13, 15], [15, 13], [13, 13]]}
        ];
        
        for (const {corner, hangs} of corners) {
            const [cr, cc] = corner;
            if (this.board[cr][cc] === 'black') {
                for (const [hr, hc] of hangs) {
                    if (this.isValidPosition(hr, hc) && this.board[hr][hc] === null) {
                        hangMoves.push({row: hr, col: hc});
                    }
                }
            }
        }
        
        return hangMoves;
    }
    
    // 获取拆边着法
    getExtensionMoves(moves) {
        const extensions = [];
        
        // 在边上寻找合适的拆边位置
        const sides = [
            // 上边
            [{row: 3, col: 6}, {row: 3, col: 9}, {row: 3, col: 12}],
            // 下边
            [{row: 15, col: 6}, {row: 15, col: 9}, {row: 15, col: 12}],
            // 左边
            [{row: 6, col: 3}, {row: 9, col: 3}, {row: 12, col: 3}],
            // 右边
            [{row: 6, col: 15}, {row: 9, col: 15}, {row: 12, col: 15}]
        ];
        
        for (const side of sides) {
            for (const pos of side) {
                if (this.board[pos.row][pos.col] === null) {
                    extensions.push(pos);
                }
            }
        }
        
        return extensions;
    }
    
    // 使用评估函数选择最佳着法
    getBestMoveByEvaluation(moves) {
        let bestMove = null;
        let bestScore = -Infinity;
        
        for (const move of moves) {
            const score = this.evaluatePosition(move.row, move.col, 'white');
            if (score > bestScore) {
                bestScore = score;
                bestMove = move;
            }
        }
        
        return bestMove || this.getRandomMove(moves);
    }
    
    // 高级位置评估函数

    
    // 安全性价值
    getSafetyValue(row, col, player, opponent) {
        let safety = 0;
        
        // 避免被提子
        if (this.wouldBeCaptured(row, col, player)) {
            safety -= 100;
        }
        
        // 避免进入对方势力范围
        const opponentInfluence = this.evaluateInfluence(row, col, opponent);
        safety -= opponentInfluence * 0.3;
        
        return safety;
    }
    
    // 模拟落子
    simulateMove(move, player, depth) {
        // 保存当前状态
        const originalBoard = this.board.map(row => [...row]);
        
        // 执行落子
        this.board[move.row][move.col] = player;
        const capturedGroups = this.checkCaptures(move.row, move.col, player);
        
        // 计算评分
        let score = this.evaluatePosition(move.row, move.col, player);
        
        // 添加全局评估
        score += this.evaluateGlobalPosition(player);
        
        // 添加高级战术评估
        score += this.evaluateAdvancedTactics(move, player);
        
        // 添加形势判断
        score += this.evaluateGamePhase(player);
        
        // 如果还有深度，继续搜索
        if (depth > 1) {
            const nextPlayer = player === 'white' ? 'black' : 'white';
            const nextMoves = this.getValidMoves();
            if (nextMoves.length > 0) {
                const nextMove = this.minimax(nextMoves, depth - 1, nextPlayer);
                if (nextMove) {
                    score += this.evaluatePosition(nextMove.row, nextMove.col, nextPlayer) * 0.7;
                }
            }
        }
        
        // 恢复棋盘状态
        this.board = originalBoard;
        
        return score;
    }
    
    // 获取评分最高的前N个落子点
    getTopMoves(moves, n) {
        const scoredMoves = moves.map(move => ({
            ...move,
            score: this.evaluatePosition(move.row, move.col, 'white')
        }));
        
        scoredMoves.sort((a, b) => b.score - a.score);
        return scoredMoves.slice(0, n);
    }
    
    // 获取棋盘上的总棋子数
    getTotalStones() {
        let count = 0;
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (this.board[row][col] !== null) {
                    count++;
                }
            }
        }
        return count;
    }

    // 扩展的开局定式库
    getOpeningMoves() {
        const totalStones = this.getTotalStones();
        let openingPatterns = [];
        
        if (totalStones < 4) {
            // 第一阶段：占角
            openingPatterns = [
                {row: 3, col: 3}, {row: 15, col: 3}, {row: 3, col: 15}, {row: 15, col: 15}, // 小目
                {row: 3, col: 9}, {row: 9, col: 3}, {row: 15, col: 9}, {row: 9, col: 15}, // 星位
                {row: 2, col: 2}, {row: 16, col: 2}, {row: 2, col: 16}, {row: 16, col: 16}  // 三三
            ];
        } else if (totalStones < 12) {
            // 第二阶段：挂角和守角
            openingPatterns = [
                // 小飞挂
                {row: 5, col: 3}, {row: 3, col: 5}, {row: 13, col: 3}, {row: 15, col: 5},
                {row: 5, col: 15}, {row: 3, col: 13}, {row: 13, col: 15}, {row: 15, col: 13},
                // 高挂
                {row: 5, col: 2}, {row: 2, col: 5}, {row: 13, col: 2}, {row: 16, col: 5},
                {row: 5, col: 16}, {row: 2, col: 13}, {row: 13, col: 16}, {row: 16, col: 13},
                // 守角
                {row: 1, col: 3}, {row: 3, col: 1}, {row: 17, col: 3}, {row: 15, col: 1},
                {row: 1, col: 15}, {row: 3, col: 17}, {row: 17, col: 15}, {row: 15, col: 17}
            ];
        } else {
            // 第三阶段：拆边和布局
            openingPatterns = [
                // 拆边
                {row: 9, col: 6}, {row: 6, col: 9}, {row: 12, col: 9}, {row: 9, col: 12},
                {row: 9, col: 3}, {row: 3, col: 9}, {row: 15, col: 9}, {row: 9, col: 15},
                // 中国流
                {row: 6, col: 6}, {row: 12, col: 6}, {row: 6, col: 12}, {row: 12, col: 12},
                // 三连星
                {row: 9, col: 9} // 天元
            ];
        }
        
        return openingPatterns.filter(pos => 
            this.board[pos.row][pos.col] === null && this.isValidMove(pos.row, pos.col, 'white')
        );
    }
    
    // 死活判断
    isGroupAlive(group) {
        const liberties = this.getGroupLiberties(group);
        
        // 基本生存条件：有两个或以上的眼位
        if (liberties.length >= 2) {
            let eyeCount = 0;
            for (let [row, col] of liberties) {
                if (this.isEyePoint(row, col, this.board[group[0][0]][group[0][1]])) {
                    eyeCount++;
                }
            }
            return eyeCount >= 2;
        }
        
        return false;
    }
    
    // 计算领域
    calculateTerritory() {
        const territory = {
            black: 0,
            white: 0,
            neutral: 0
        };
        
        const visited = Array(19).fill().map(() => Array(19).fill(false));
        
        for (let row = 0; row < 19; row++) {
            for (let col = 0; col < 19; col++) {
                if (!visited[row][col] && this.board[row][col] === null) {
                    const region = this.getEmptyRegion(row, col, visited);
                    const owner = this.determineRegionOwner(region);
                    territory[owner] += region.length;
                }
            }
        }
        
        return territory;
    }
    
    // 获取空白区域
    getEmptyRegion(startRow, startCol, visited) {
        const region = [];
        const stack = [[startRow, startCol]];
        
        while (stack.length > 0) {
            const [row, col] = stack.pop();
            
            if (visited[row][col] || this.board[row][col] !== null) {
                continue;
            }
            
            visited[row][col] = true;
            region.push([row, col]);
            
            const directions = [[-1,0], [1,0], [0,-1], [0,1]];
            for (let [dr, dc] of directions) {
                const newRow = row + dr, newCol = col + dc;
                if (this.isValidPosition(newRow, newCol) && !visited[newRow][newCol]) {
                    stack.push([newRow, newCol]);
                }
            }
        }
        
        return region;
    }
    
    // 判断区域归属
    determineRegionOwner(region) {
        const surroundingStones = new Set();
        
        for (let [row, col] of region) {
            const directions = [[-1,0], [1,0], [0,-1], [0,1]];
            for (let [dr, dc] of directions) {
                const newRow = row + dr, newCol = col + dc;
                if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] !== null) {
                    surroundingStones.add(this.board[newRow][newCol]);
                }
            }
        }
        
        if (surroundingStones.size === 1) {
            return surroundingStones.has('black') ? 'black' : 'white';
        }
        
        return 'neutral';
     }
     
     // 高级战术评估
     evaluateAdvancedTactics(move, player) {
         let tacticalScore = 0;
         const opponent = player === 'white' ? 'black' : 'white';
         
         // 临时放置棋子
         this.board[move.row][move.col] = player;
         
         // 双打评估（同时威胁两个敌方棋群）
         const threatenedGroups = this.getThreatenedGroups(move.row, move.col, opponent);
         if (threatenedGroups.length >= 2) {
             tacticalScore += 80;
         }
         
         // 切断评估（分离敌方棋子）
         if (this.createsCut(move.row, move.col, opponent)) {
             tacticalScore += 60;
         }
         
         // 连接评估（连接己方棋群）
         if (this.connectsGroups(move.row, move.col, player)) {
             tacticalScore += 50;
         }
         
         // 做眼评估
         if (this.createsEye(move.row, move.col, player)) {
             tacticalScore += 40;
         }
         
         // 破眼评估
         if (this.destroysEye(move.row, move.col, opponent)) {
             tacticalScore += 35;
         }
         
         // 征子评估
         if (this.isLadder(move.row, move.col, opponent)) {
             tacticalScore += 70;
         }
         
         this.board[move.row][move.col] = null;
         
         return tacticalScore;
     }
     
     // 形势判断
     evaluateGamePhase(player) {
         const totalStones = this.getTotalStones();
         const territory = this.calculateTerritory();
         let phaseScore = 0;
         
         if (totalStones < 50) {
             // 开局阶段：重视发展
             phaseScore += territory[player] * 2;
         } else if (totalStones < 250) {
             // 中盘阶段：重视攻防
             const playerStones = this.countStones(player);
             const opponentStones = this.countStones(player === 'white' ? 'black' : 'white');
             phaseScore += (playerStones - opponentStones) * 3;
         } else {
             // 终局阶段：重视实地
             phaseScore += territory[player] * 4;
             phaseScore -= territory.neutral * 0.5; // 减少中性区域的价值
         }
         
         return phaseScore;
     }
     
     // 获取受威胁的棋群
     getThreatenedGroups(row, col, opponent) {
         const threatenedGroups = [];
         const directions = [[-1,0], [1,0], [0,-1], [0,1]];
         
         for (let [dr, dc] of directions) {
             const newRow = row + dr, newCol = col + dc;
             if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === opponent) {
                 const group = this.getGroup(newRow, newCol);
                 const liberties = this.getGroupLiberties(group);
                 if (liberties.length <= 2) {
                     threatenedGroups.push(group);
                 }
             }
         }
         
         return threatenedGroups;
     }
     
     // 检查是否创造切断
     createsCut(row, col, opponent) {
         const directions = [[-1,-1], [-1,1], [1,-1], [1,1]];
         let cutCount = 0;
         
         for (let [dr, dc] of directions) {
             const pos1 = [row + dr, col + dc];
             const pos2 = [row - dr, col - dc];
             
             if (this.isValidPosition(pos1[0], pos1[1]) && this.isValidPosition(pos2[0], pos2[1])) {
                 if (this.board[pos1[0]][pos1[1]] === opponent && this.board[pos2[0]][pos2[1]] === opponent) {
                     // 检查是否真的被切断
                     if (!this.areConnected(pos1[0], pos1[1], pos2[0], pos2[1], opponent)) {
                         cutCount++;
                     }
                 }
             }
         }
         
         return cutCount > 0;
     }
     
     // 检查是否连接棋群
     connectsGroups(row, col, player) {
         const directions = [[-1,0], [1,0], [0,-1], [0,1]];
         const adjacentGroups = new Set();
         
         for (let [dr, dc] of directions) {
             const newRow = row + dr, newCol = col + dc;
             if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === player) {
                 const group = this.getGroup(newRow, newCol);
                 adjacentGroups.add(JSON.stringify(group.sort()));
             }
         }
         
         return adjacentGroups.size >= 2;
     }
     
     // 检查是否做眼
     createsEye(row, col, player) {
         return this.isEyePoint(row, col, player);
     }
     
     // 检查是否破眼
     destroysEye(row, col, opponent) {
         return this.isEyePoint(row, col, opponent);
     }
     
     // 简化的征子判断
     isLadder(row, col, opponent) {
         const directions = [[-1,0], [1,0], [0,-1], [0,1]];
         
         for (let [dr, dc] of directions) {
             const newRow = row + dr, newCol = col + dc;
             if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === opponent) {
                 const group = this.getGroup(newRow, newCol);
                 const liberties = this.getGroupLiberties(group);
                 if (liberties.length === 1 && liberties[0][0] === row && liberties[0][1] === col) {
                     return true; // 简化判断：如果能提子就认为是征子
                 }
             }
         }
         
         return false;
     }
     
     // 检查两点是否连通
     areConnected(row1, col1, row2, col2, player) {
         if (this.board[row1][col1] !== player || this.board[row2][col2] !== player) {
             return false;
         }
         
         const visited = Array(19).fill().map(() => Array(19).fill(false));
         const stack = [[row1, col1]];
         visited[row1][col1] = true;
         
         while (stack.length > 0) {
             const [row, col] = stack.pop();
             
             if (row === row2 && col === col2) {
                 return true;
             }
             
             const directions = [[-1,0], [1,0], [0,-1], [0,1]];
             for (let [dr, dc] of directions) {
                 const newRow = row + dr, newCol = col + dc;
                 if (this.isValidPosition(newRow, newCol) && !visited[newRow][newCol] && this.board[newRow][newCol] === player) {
                     visited[newRow][newCol] = true;
                     stack.push([newRow, newCol]);
                 }
             }
         }
         
         return false;
     }
     
     // 计算棋子数量
     countStones(player) {
         let count = 0;
         for (let row = 0; row < 19; row++) {
             for (let col = 0; col < 19; col++) {
                 if (this.board[row][col] === player) {
                     count++;
                 }
             }
         }
         return count;
     }
     
     evaluateMove(row, col, player) {
        let score = 0;
        
        // 临时放置棋子
        this.board[row][col] = player;
        
        // 评估提子数量
        const capturedGroups = this.checkCaptures(row, col, player);
        score += capturedGroups.reduce((sum, group) => sum + group.length, 0) * 10;
        
        // 评估位置价值（角落和边缘较好）
        if ((row < 4 || row > 14) && (col < 4 || col > 14)) {
            score += 5;
        }
        
        // 评估连接性
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        directions.forEach(([dr, dc]) => {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (this.isValidPosition(newRow, newCol) && 
                this.board[newRow][newCol] === player) {
                score += 2;
            }
        });
        
        // 恢复棋盘
        this.board[row][col] = null;
        
        return score;
    }
    
    // 改进的位置评估函数
    evaluatePosition(row, col, player) {
        let score = 0;
        
        // 角部价值最高
        if ((row <= 3 || row >= 15) && (col <= 3 || col >= 15)) {
            score += 50;
        }
        // 边部价值中等
        else if (row <= 3 || row >= 15 || col <= 3 || col >= 15) {
            score += 30;
        }
        // 中央价值较低但有影响力
        else if (row >= 7 && row <= 11 && col >= 7 && col <= 11) {
            score += 20;
        }
        
        // 星位和小目加分
        const starPoints = [[3,3], [9,3], [15,3], [3,9], [9,9], [15,9], [3,15], [9,15], [15,15]];
        if (starPoints.some(point => point[0] === row && point[1] === col)) {
            score += 25;
        }
        
        // 临时放置棋子进行评估
        this.board[row][col] = player;
        
        // 连接己方棋子
        const directions = [[-1,0], [1,0], [0,-1], [0,1], [-1,-1], [-1,1], [1,-1], [1,1]];
        let friendlyNeighbors = 0;
        let enemyNeighbors = 0;
        
        directions.forEach(([dr, dc]) => {
            const newRow = row + dr, newCol = col + dc;
            if (this.isValidPosition(newRow, newCol)) {
                if (this.board[newRow][newCol] === player) {
                    friendlyNeighbors++;
                } else if (this.board[newRow][newCol] !== null) {
                    enemyNeighbors++;
                }
            }
        });
        
        score += friendlyNeighbors * 15;
        score += enemyNeighbors * 10; // 靠近敌子也有价值（攻击）
        
        // 检查是否能提子
        const capturedGroups = this.checkCaptures(row, col, player);
        score += capturedGroups.reduce((sum, group) => sum + group.length, 0) * 100;
        
        // 检查是否能救己方棋子
        if (this.canSaveGroup(row, col, player)) {
            score += 80;
        }
        
        // 避免被提子
        if (this.wouldBeCaptured(row, col, player)) {
            score -= 200;
        }
        
        // 眼位价值评估
        if (this.isEyePoint(row, col, player)) {
            score += 60;
        }
        
        // 破坏对方眼位
        const opponent = player === 'white' ? 'black' : 'white';
        if (this.isEyePoint(row, col, opponent)) {
            score += 40;
        }
        
        // 形状评估
        score += this.evaluateShape(row, col, player);
        
        // 影响力评估
        score += this.evaluateInfluence(row, col, player);
        
        // 恢复棋盘
        this.board[row][col] = null;
        
        return score;
    }

    // 检查是否能救己方棋子
    canSaveGroup(row, col, player) {
        const directions = [[-1,0], [1,0], [0,-1], [0,1]];
        
        for (let [dr, dc] of directions) {
            const newRow = row + dr, newCol = col + dc;
            if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === player) {
                const group = this.getGroup(newRow, newCol);
                const liberties = this.getGroupLiberties(group);
                if (liberties.length === 1 && liberties[0][0] === row && liberties[0][1] === col) {
                    return true;
                }
            }
        }
        return false;
    }

    // 检查落子后是否会被提子
    wouldBeCaptured(row, col, player) {
        // 临时放置棋子
        this.board[row][col] = player;
        
        const group = this.getGroup(row, col);
        const liberties = this.getGroupLiberties(group);
        const wouldBeCaptured = liberties.length === 0;
        
        // 移除临时棋子
        this.board[row][col] = null;
        
        return wouldBeCaptured;
    }
    
    // 判断是否是眼位
    isEyePoint(row, col, player) {
        // 检查周围是否都是己方棋子或边界
        const directions = [[-1,0], [1,0], [0,-1], [0,1]];
        let friendlyCount = 0;
        let totalCount = 0;
        
        for (let [dr, dc] of directions) {
            const newRow = row + dr, newCol = col + dc;
            if (this.isValidPosition(newRow, newCol)) {
                totalCount++;
                if (this.board[newRow][newCol] === player) {
                    friendlyCount++;
                }
            } else {
                // 边界也算作友好
                friendlyCount++;
                totalCount++;
            }
        }
        
        // 如果周围都是己方棋子或边界，则可能是眼位
        if (friendlyCount === totalCount) {
            // 检查对角线位置
            const diagonals = [[-1,-1], [-1,1], [1,-1], [1,1]];
            let diagonalFriendly = 0;
            let diagonalTotal = 0;
            
            for (let [dr, dc] of diagonals) {
                const newRow = row + dr, newCol = col + dc;
                if (this.isValidPosition(newRow, newCol)) {
                    diagonalTotal++;
                    if (this.board[newRow][newCol] === player) {
                        diagonalFriendly++;
                    }
                } else {
                    diagonalFriendly++;
                    diagonalTotal++;
                }
            }
            
            // 真眼需要对角线位置也大部分是友好的
            return diagonalFriendly >= diagonalTotal * 0.75;
        }
        
        return false;
    }
    
    // 形状评估
    evaluateShape(row, col, player) {
        let shapeScore = 0;
        
        // 检查是否形成好形状
        const patterns = [
            // 虎口
            [[-1,0], [0,-1], [-1,-1]],
            [[-1,0], [0,1], [-1,1]],
            [[1,0], [0,-1], [1,-1]],
            [[1,0], [0,1], [1,1]],
            // 飞
            [[-2,0], [-1,0]],
            [[2,0], [1,0]],
            [[0,-2], [0,-1]],
            [[0,2], [0,1]]
        ];
        
        for (let pattern of patterns) {
            let matches = 0;
            for (let [dr, dc] of pattern) {
                const newRow = row + dr, newCol = col + dc;
                if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === player) {
                    matches++;
                }
            }
            if (matches === pattern.length) {
                shapeScore += 10;
            }
        }
        
        return shapeScore;
    }
    
    // 影响力评估
    evaluateInfluence(row, col, player) {
        let influence = 0;
        
        // 计算对周围区域的影响
        for (let r = Math.max(0, row - 3); r <= Math.min(18, row + 3); r++) {
            for (let c = Math.max(0, col - 3); c <= Math.min(18, col + 3); c++) {
                if (this.board[r][c] === null) {
                    const distance = Math.abs(r - row) + Math.abs(c - col);
                    if (distance <= 3) {
                        influence += (4 - distance) * 2;
                    }
                }
            }
        }
        
        return influence;
    }
    
    // 紧急情况判断
    getUrgentMoves(moves, player) {
        const urgentMoves = [];
        
        for (const move of moves) {
            let urgency = 0;
            
            // 临时放置棋子
            this.board[move.row][move.col] = player;
            
            // 检查是否能提子（高优先级）
            const capturedGroups = this.checkCaptures(move.row, move.col, player);
            if (capturedGroups.length > 0) {
                urgency += capturedGroups.reduce((sum, group) => sum + group.length, 0) * 200;
            }
            
            // 检查是否能救己方棋子（高优先级）
            if (this.canSaveGroup(move.row, move.col, player)) {
                urgency += 150;
            }
            
            // 检查是否阻止对方提子
            const opponent = player === 'white' ? 'black' : 'white';
            this.board[move.row][move.col] = null;
            this.board[move.row][move.col] = opponent;
            const opponentCaptures = this.checkCaptures(move.row, move.col, opponent);
            if (opponentCaptures.length > 0) {
                urgency += opponentCaptures.reduce((sum, group) => sum + group.length, 0) * 100;
            }
            
            this.board[move.row][move.col] = null;
            
            if (urgency > 100) {
                urgentMoves.push({...move, urgency});
            }
        }
        
        return urgentMoves.sort((a, b) => b.urgency - a.urgency);
    }
    
    // 开局候选点
    getOpeningCandidates(moves, player) {
        const openingMoves = this.getOpeningMoves();
        const candidates = [];
        
        // 优先选择定式点
        for (const move of moves) {
            if (openingMoves.some(op => op.row === move.row && op.col === move.col)) {
                candidates.push({...move, priority: 100});
            } else if ((move.row <= 3 || move.row >= 15) && (move.col <= 3 || move.col >= 15)) {
                candidates.push({...move, priority: 80}); // 角部
            } else if (move.row <= 3 || move.row >= 15 || move.col <= 3 || move.col >= 15) {
                candidates.push({...move, priority: 60}); // 边部
            } else {
                candidates.push({...move, priority: 20}); // 其他
            }
        }
        
        return candidates.sort((a, b) => b.priority - a.priority);
    }
    
    // 中盘候选点
    getMiddlegameCandidates(moves, player) {
        const candidates = [];
        
        for (const move of moves) {
            let score = this.evaluatePosition(move.row, move.col, player);
            
            // 中盘重视连接和攻击
            const directions = [[-1,0], [1,0], [0,-1], [0,1]];
            let tacticalValue = 0;
            
            directions.forEach(([dr, dc]) => {
                const newRow = move.row + dr, newCol = move.col + dc;
                if (this.isValidPosition(newRow, newCol)) {
                    if (this.board[newRow][newCol] === player) {
                        tacticalValue += 20; // 连接己方
                    } else if (this.board[newRow][newCol] !== null) {
                        tacticalValue += 15; // 攻击对方
                    }
                }
            });
            
            score += tacticalValue;
            candidates.push({...move, score});
        }
        
        return candidates.sort((a, b) => b.score - a.score);
    }
    
    // 终局候选点
    getEndgameCandidates(moves, player) {
        const candidates = [];
        
        for (const move of moves) {
            let score = 0;
            
            // 终局重视边界和眼位
            if (this.isEyePoint(move.row, move.col, player)) {
                score += 100;
            }
            
            const opponent = player === 'white' ? 'black' : 'white';
            if (this.isEyePoint(move.row, move.col, opponent)) {
                score += 80; // 破坏对方眼位
            }
            
            // 边界争夺
            if (this.isBoundaryPoint(move.row, move.col)) {
                score += 50;
            }
            
            candidates.push({...move, score});
        }
        
        return candidates.sort((a, b) => b.score - a.score);
    }
    
    // 判断是否是边界点
    isBoundaryPoint(row, col) {
        const directions = [[-1,0], [1,0], [0,-1], [0,1]];
        let emptyCount = 0;
        let occupiedCount = 0;
        
        for (let [dr, dc] of directions) {
            const newRow = row + dr, newCol = col + dc;
            if (this.isValidPosition(newRow, newCol)) {
                if (this.board[newRow][newCol] === null) {
                    emptyCount++;
                } else {
                    occupiedCount++;
                }
            }
        }
        
        return emptyCount > 0 && occupiedCount > 0;
    }
    
    // 全局位置评估
    evaluateGlobalPosition(player) {
        let globalScore = 0;
        const opponent = player === 'white' ? 'black' : 'white';
        
        // 计算己方和对方的棋子数量
        let playerStones = 0;
        let opponentStones = 0;
        let playerGroups = 0;
        let opponentGroups = 0;
        
        const visited = Array(19).fill().map(() => Array(19).fill(false));
        
        for (let row = 0; row < 19; row++) {
            for (let col = 0; col < 19; col++) {
                if (!visited[row][col] && this.board[row][col] !== null) {
                    const group = this.getGroup(row, col);
                    group.forEach(([r, c]) => visited[r][c] = true);
                    
                    if (this.board[row][col] === player) {
                        playerStones += group.length;
                        playerGroups++;
                        
                        // 评估棋群的健康度
                        const liberties = this.getGroupLiberties(group);
                        if (liberties.length === 1) {
                            globalScore -= 50; // 危险棋群
                        } else if (liberties.length >= 3) {
                            globalScore += 20; // 安全棋群
                        }
                    } else {
                        opponentStones += group.length;
                        opponentGroups++;
                        
                        // 攻击对方危险棋群
                        const liberties = this.getGroupLiberties(group);
                        if (liberties.length === 1) {
                            globalScore += 30; // 对方危险棋群
                        }
                    }
                }
            }
        }
        
        // 棋群数量评估（少而强的棋群更好）
        if (playerGroups > 0) {
            globalScore += (playerStones / playerGroups) * 5;
        }
        
        return globalScore;
    }
    
    passMove() {
        this.passCount++;
        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        
        if (this.passCount >= 2) {
            this.endGame();
        } else {
            this.showMessage(`${this.currentPlayer === 'black' ? '黑棋' : '白棋'}跳过`);
            this.updateUI();
            
            // 如果是AI回合，延迟执行AI移动
            if (this.currentPlayer === 'white' && !this.gameEnded) {
                setTimeout(() => this.makeAIMove(), 500);
            }
        }
    }
    
    undoMove() {
        if (this.gameHistory.length === 0) {
            this.showMessage('没有可以悔棋的步骤');
            return;
        }
        
        const lastState = this.gameHistory.pop();
        this.board = lastState.board;
        this.currentPlayer = lastState.currentPlayer;
        this.capturedStones = lastState.capturedStones;
        this.lastMove = lastState.lastMove;
        this.passCount = lastState.passCount;
        this.koPosition = lastState.koPosition;
        
        this.renderBoard();
        this.updateUI();
        this.showMessage('已悔棋');
    }
    
    saveGameState() {
        this.gameHistory.push({
            board: this.board.map(row => [...row]),
            currentPlayer: this.currentPlayer,
            capturedStones: { ...this.capturedStones },
            lastMove: this.lastMove ? { ...this.lastMove } : null,
            passCount: this.passCount,
            koPosition: this.koPosition ? { ...this.koPosition } : null
        });
        
        // 限制历史记录数量
        if (this.gameHistory.length > 10) {
            this.gameHistory.shift();
        }
    }
    
    newGame() {
        this.initializeBoard();
        this.currentPlayer = 'black';
        this.gameHistory = [];
        this.capturedStones = { black: 0, white: 0 };
        this.lastMove = null;
        this.gameEnded = false;
        this.passCount = 0;
        this.koPosition = null;
        
        this.renderBoard();
        this.updateUI();
        this.showMessage('新游戏开始，黑棋先行');
    }
    
    endGame() {
        this.gameEnded = true;
        this.showMessage('游戏结束！双方都跳过了回合。');
    }
    
    updateUI() {
        const currentPlayerElement = document.getElementById('currentPlayerColor');
        currentPlayerElement.textContent = this.currentPlayer === 'black' ? '黑棋' : '白棋';
        currentPlayerElement.className = `player-${this.currentPlayer}`;
        
        document.getElementById('blackCaptured').textContent = this.capturedStones.black;
        document.getElementById('whiteCaptured').textContent = this.capturedStones.white;
    }
    
    showMessage(message) {
        document.getElementById('gameMessage').textContent = message;
        
        // 3秒后清除消息
        setTimeout(() => {
            if (!this.gameEnded) {
                document.getElementById('gameMessage').textContent = 
                    this.currentPlayer === 'black' ? '轮到黑棋下子' : 'AI正在思考...';
            }
        }, 3000);
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new GoGame();
});