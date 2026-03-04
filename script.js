// ────────────────────────────────────────────────
// Neo Core Chat – Groq Direct (Testing Only)
// API KEY EXPOSED – ONLY FOR LOCAL TESTING!
// ────────────────────────────────────────────────

'use strict';

const GROQ_API_KEY = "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";
const MODEL = "qwen/qwen3-32b"; // ya qwen-2.5-32b, qwen-2.5-coder-32b etc jo chaho

var chatHistory = [];
var lastInput = "";

// Initialize on page load
window.addEventListener('load', function() {
    var inputWrapper = document.getElementById('inputWrapper');
    setTimeout(function() {
        inputWrapper.classList.add('center');
    }, 100);
});

// Toggle thought process visibility
window.toggleThought = function(id) {
    var el = document.getElementById('thought_' + id);
    var icon = document.getElementById('icon_' + id);
    if (el) {
        el.style.display = (el.style.display === 'none') ? 'block' : 'none';
        icon.classList.toggle('rotate-180');
    }
};

// Escape HTML to prevent XSS
function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Main reasoning / chat function
window.startReasoning = async function(isRetry = false) {
    var inputField = document.getElementById('userInput');
    var input = isRetry ? lastInput : inputField.value.trim();
   
    if (!input) return;
   
    lastInput = input;
    document.getElementById('regenContainer').style.display = 'none';
    document.getElementById('inputWrapper').className = 'bottom';
    
    var chatBox = document.getElementById('chatBox');

    // Add user message
    if (!isRetry) {
        chatBox.innerHTML += '<div class="flex justify-end"><div class="user-bubble">' + escapeHtml(input) + '</div></div>';
        inputField.value = '';
    }

    var aiId = Date.now();

    // Add AI placeholder
    chatBox.innerHTML += '<div id="container_' + aiId + '" class="ai-container">' +
        '<div class="flex items-center gap-2 mb-2 cursor-pointer select-none" onclick="toggleThought(\'' + aiId + '\')">' +
        '<svg id="icon_' + aiId + '" class="w-3 h-3 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">' +
        '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M19 9l-7 7-7-7"/></svg>' +
        '<div id="header_' + aiId + '" class="text-[9px] font-black text-black uppercase tracking-[0.2em] step-fade">Initializing</div>' +
        '</div>' +
        '<div id="thought_' + aiId + '" class="thought-process" style="display:none;">' +
        '<div id="load_' + aiId + '" class="opacity-40 italic">Thinking...</div>' +
        '</div>' +
        '<div id="concl_' + aiId + '" class="conclusion"></div>' +
        '</div>';

    var headerEl = document.getElementById('header_' + aiId);
    var phrases = ["Processing", "Analyzing", "Structuring", "Reasoning"];
    var i = 0;
    var interval = setInterval(function() {
        headerEl.innerText = phrases[i % phrases.length];
        i++;
    }, 1500);

    if (!isRetry) {
        chatHistory.push({role: "user", content: input});
    }

    try {
        var response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + GROQ_API_KEY
            },
            body: JSON.stringify({
                model: MODEL,
                messages: chatHistory,
                temperature: 0.7,
                max_tokens: 8192,
                top_p: 0.95,
                stream: false
            })
        });

        clearInterval(interval);
        headerEl.classList.remove('step-fade');
        headerEl.innerText = "Neo";

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error("Groq API error: " + (errData.error?.message || response.statusText));
        }

        var data = await response.json();
        var aiResponse = data.choices?.[0]?.message?.content?.trim() || "";

        if (!aiResponse) {
            throw new Error("Empty response from Groq");
        }

        chatHistory.push({role: "assistant", content: aiResponse});
        parseAndDisplay(aiResponse, aiId);
        window.scrollTo({top: document.body.scrollHeight, behavior: 'smooth'});
    } catch (e) {
        clearInterval(interval);
        headerEl.classList.remove('step-fade');
        headerEl.innerHTML = '<span class="error-text">ERROR: ' + escapeHtml(e.message) + '</span>';
        document.getElementById('regenContainer').style.display = 'flex';
        console.error('Chat error:', e);
    }
};

// Parse [THOUGHT] and [CONCLUSION] style + markdown
function parseAndDisplay(text, id) {
    var parts = text.split(/\[CONCLUSION\]/i);
    var thought = (parts[0] || "").replace(/\[THOUGHT\]/gi, "").trim();
    var conclusion = parts[1] || parts[0];
    var thoughtDiv = document.getElementById('thought_' + id);
    var conclusionDiv = document.getElementById('concl_' + id);
    thoughtDiv.innerHTML = escapeHtml(thought).replace(/\n/g, '<br>');
    var cleanConclusion = conclusion
        .replace(/\[CONCLUSION\]/gi, "")
        .replace(/\[THOUGHT\]/gi, "")
        .trim();
    conclusionDiv.innerHTML = parseMarkdown(cleanConclusion);
}

// Very basic markdown → HTML parser
function parseMarkdown(text) {
    if (!text) return '';
    var html = text.trim();

    // Code blocks with copy button
    html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, function(match, lang, code) {
        var language = lang || 'text';
        var displayLang = language.toUpperCase();
        var escapedCode = escapeHtml(code.trim());
        return '<div class="code-wrapper">' +
            '<div class="code-header">' +
            '<span class="code-lang">' + displayLang + '</span>' +
            '<span class="code-copy" onclick="copyCode(this)" title="Copy code">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
            '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
            '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
            '</svg>' +
            '</span>' +
            '</div>' +
            '<div class="code-block"><code>' + escapedCode + '</code></div>' +
            '</div>';
    });

    // Tables (very simple)
    var lines = html.split('\n');
    var inTable = false;
    var tableBuffer = [];
    var finalParts = [];
    for (var j = 0; j < lines.length; j++) {
        var line = lines[j];
        if (line.trim().startsWith('|')) {
            inTable = true;
            tableBuffer.push(line);
        } else {
            if (inTable) {
                finalParts.push(renderTable(tableBuffer));
                tableBuffer = [];
                inTable = false;
            }
            finalParts.push(line);
        }
    }
    if (inTable) finalParts.push(renderTable(tableBuffer));
    html = finalParts.join('\n');

    // Bold, headers, lists, breaks
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^\* (.*)/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, function(match) {
        return '<ul>' + match + '</ul>';
    });
    html = html.replace(/\n\n/g, '<div style="height:8px"></div>');
    html = html.replace(/\n/g, '<br>');

    return html;
}

function renderTable(rows) {
    if (!rows || rows.length === 0) return '';
   
    var tableHtml = '<div class="dynamic-table-wrapper"><table>';
    for (var i = 0; i < rows.length; i++) {
        var cells = rows[i].split('|').map(c => c.trim()).filter(c => c !== "");
        var tag = (i === 0 || rows[i].includes('---')) ? 'th' : 'td';
        if (rows[i].includes('---')) continue; // skip separator
        tableHtml += '<tr>' + cells.map(c => '<' + tag + '>' + c + '</' + tag + '>').join('') + '</tr>';
    }
    tableHtml += '</table></div>';
    return tableHtml;
}

// Copy code functionality
window.copyCode = function(btn) {
    var code = btn.parentElement.nextElementSibling.querySelector('code').innerText;
    navigator.clipboard.writeText(code).then(() => {
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        setTimeout(() => {
            btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
        }, 1800);
    }).catch(err => console.error('Copy failed', err));
};