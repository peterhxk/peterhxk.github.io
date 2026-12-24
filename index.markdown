---
layout: default
title: Home
---

## **Greetings!**

I am a Computer Engineering student at McGill University with a passion for quantitative research, production data pipelines, and backend distributed systems.

### **Experiences**

<div class="interactive-grid">

{% capture usra_content %}

<ul>
  <li>Supervised by Prof. Archie Huang</li>
  <li>Engineered a <a href="https://github.com/peterhxk/BIXIMapping" target="_blank">BIXI route inference pipeline</a> over 14M+ bike-share trips: OSMnx street-network graphs, A*/ALT pathfinding, and parallel origin-destination processing</li>
  <li>Developed anomaly detection models using logistic regression and decision trees to predict Montreal events from data</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="Student ML Researcher, NSERC USRA" 
   company="Concordia University" 
   date="May 2026 - Aug 2026" 
   tech="Python, OSMnx, A*/ALT, Logistic Regression, Decision Trees"
   content=usra_content %}

{% capture drakkar_content %}

<ul>
  <li>Engineered multithreaded C++ pipelines fetching from short-interest vendor APIs with an 80-worker pool, optimized until latency was I/O-bound; evaluated forward-return signal significance with decision tree models and Spearman correlation</li>
  <li>Backtested four event-driven index-inclusion strategies (closing-auction reversal on forced tracker flow, momentum long/short on removals), reaching +205 bps mean per date at 78% win rate and IR 3.13 on the momentum book; built a rule-based reference-date predictor (5/5 removals correct on June 2026 rebalance) and cross-validated across S&amp;P 500 and DJIA</li>
  <li>Developed an end-to-end NLP pipeline processing SEDAR filings using FinBERT and LLM-based classification, with language detection to eliminate duplicate English/French filings; engineered a multi-factor filtering and backtesting framework generating 500 bps excess return</li>
  <li>Analyzed SIP consolidated NA equity and ETF data with PySpark, bucketing trading sessions by market cap to quantify venue concentration, on-off-exchange share, spreads, and block flow; informing optimized overnight routing execution</li>
  <li>Built a Lua Wireshark dissector to decode market-data packets against venue specifications and a script to convert historical PCAP captures into domain-specific CSV files</li>
  <li>Implemented caching and change detection, consolidated CSV output through a single writer, and delivered updates via SFTP to support near-real-time data consumption</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="Hedge Fund Programmer Intern" 
   company="Drakkar Capital" 
   date="Jan 2026 - Aug 2026" 
   tech="C++, Python, PySpark, FinBERT, LLMs, Lua, Wireshark"
   content=drakkar_content %}

{% capture transport_content %}

<ul>
  <li>Shipped production ETL pipelines processing millions of financial records using PySpark on Azure Databricks, delivering a real-time Power BI dashboard; deployed a DOCX document ingestion pipeline; optimized an existing data pipeline from string-based parsing to structured JSON, cutting runtime by 90%</li>
  <li>Deployed automatic task creation from department work orders and designed an LLM-driven ingestion pipeline for categorization, deduplication, and evaluation; built production Power BI dashboards used across multiple business units</li>
  <li>Contributed to Azure workspace consolidation by adapting legacy scripts into reusable jobs; supported workspace decommissioning, cluster and warehouse management, and IAM access controls</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="Data Engineer Intern" 
   company="Transport Canada" 
   date="Sept 2025 - Dec 2025" 
   tech="PySpark, Azure Databricks, Azure Data Factory, Azure DevOps, Power BI, Git, SQL, Python"
   content=transport_content %}

{% capture ailab_content %}

<ul>
  <li>Applied large-scale ETL from HuggingFace datasets and word embeddings (Word2Vec, RoBERTa) to perform sentiment analysis and media bias detection on news articles</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="Student Researcher" 
   company="McGill AI Lab" 
   date="Aug 2025 - Dec 2025" 
   tech="NLP, Word Embeddings, Web Scraping, Data Processing"
   content=ailab_content %}

{% capture cloudact_content %}

<ul>
  <li>Built an automated LLM pipeline to monitor SEC RSS feeds and extract structured data from S-1 filings at 90% accuracy; implemented semantic chunking via word embeddings, PostgreSQL storage, and deployed on Render</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="AI Developer Intern" 
   company="CloudAct CPA" 
   date="Aug 2025 - Sept 2025" 
   tech="NLP, LLM, Word Embeddings, PostgreSQL, Render, RAG, LangChain, BeautifulSoup"
   content=cloudact_content %}

{% capture coinchain_content %}

<ul>
  <li>Designed AWS cloud solutions incorporating VPC networking, IAM access controls, Auto Scaling, and cost-effective backup strategies; assisted clients with SaaS listings on AWS Marketplace</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="AWS Cloud Engineer Intern" 
   company="Coinchain Inc." 
   date="May 2025 - Aug 2025" 
   tech="AWS, VPC, EC2, S3, RDS, IAM, CloudFront, Route 53"
   content=coinchain_content %}

{% capture compete_content %}

<ul>
  <li>Weekly training, mock interviews, and contests</li>
</ul>
{% endcapture %}
{% include experience-block.html 
   title="Competitive Programming Trainer" 
   company="Compete McGill" 
   date="Sept 2026 - Dec 2026" 
   content=compete_content %}

</div>

### **Projects**

<div class="interactive-grid">

{% capture bixi_content %}

<p><strong>Tech:</strong> Python, OSMnx, NetworkX</p>
<img class="project-figure" src="{{ '/assets/bixi/flow-heatmap.webp' | relative_url }}" width="1600" height="1325" loading="lazy" alt="Heatmap of estimated 2025 BIXI traffic on Montreal streets, with the heaviest segments around the Plateau and downtown">
<ul>
  <li>Routed 14,197,540 BIXI trips from 2025 (537,918 unique origin-destination pairs) over a Montreal bike and walk graph of 163,769 nodes and 514,387 edges</li>
  <li>Benchmarked Dijkstra, A*, and ALT on the real workload; ALT saves an estimated 54 hours over Dijkstra on the full pipeline</li>
  <li>Built a classifier that detects La Ronde fireworks nights from bike flows, with 0.94 precision and 0.94 recall (31 of 33 shows, 2022-2025)</li>
</ul>
<p><a href="https://github.com/peterhxk/BIXIMapping" target="_blank">View on GitHub</a></p>
{% endcapture %}
{% include project-block.html 
   title="BIXI Montreal: Network Flow, Routing &amp; Anomaly Detection" 
   meta="Graph Algorithms, ML"
   content=bixi_content %}

{% capture networkx_content %}

<p><strong>Tech:</strong> Python, NetworkX</p>
<ul>
  <li>Proposed and implemented an ALT landmark heuristic (A*, Landmarks, Triangle inequality; Goldberg &amp; Harrelson 2005) for NetworkX's <code>astar_path</code>; maintainer-endorsed proposal, PR under review</li>
  <li>Benchmarked on a 163K-node road network: 85% median query-time reduction vs. Dijkstra with identical-cost paths</li>
</ul>
<p><a href="https://github.com/networkx/networkx/pull/8767" target="_blank">View pull request #8767</a></p>
{% endcapture %}
{% include project-block.html 
   title="NetworkX: Open-Source Contribution" 
   meta="ALT Heuristic, PR in review"
   content=networkx_content %}

{% capture mcgillgo_content %}

<p><strong>Tech:</strong> Next.js, FastAPI, Gemini, Selenium, MongoDB</p>
<ul>
  <li>Full-stack platform improving McGill student experience for exchange program research; Gemini-powered semantic search with Selenium scraping, FastAPI backend, and MongoDB</li>
</ul>
<p><a href="https://devpost.com/software/exchange-v1hmq8" target="_blank">View on Devpost</a></p>
{% endcapture %}
{% include project-block.html 
   title="McGill Go" 
   meta="McHacks 2026, 1st Place Overall"
   content=mcgillgo_content %}

{% capture fashion_content %}

<p><strong>Tech:</strong> Java, Spring Boot, Vue.js, PostgreSQL, Gradle, JUnit</p>
<ul>
  <li>Owned the ShoppingCart subsystem of a full-stack e-commerce platform end-to-end (REST controller, service layer, DTOs, unit/integration tests) and built 3 Vue.js frontend pages (Order Management, Cart, Order History)</li>
  <li>Designed RESTful API contracts and a JPA domain model with role-based access invariants across the cart-to-order lifecycle</li>
</ul>
<p><a href="https://github.com/McGill-ECSE321-W26/ecse321-project-06" target="_blank">View on GitHub</a></p>
{% endcapture %}
{% include project-block.html 
   title="Online Fashion Store Platform" 
   meta="Full-Stack, 7-person team"
   content=fashion_content %}

{% capture mood_content %}

<p><strong>Tech:</strong> Python, PyTorch, OpenCV, ResNet-152</p>
<ul>
  <li>Fine-tuned ResNet-152 on emotion detection dataset for real-time facial expression recognition</li>
  <li>Implemented live camera feed integration with visual effects based on detected emotions</li>
</ul>
<p><a href="https://github.com/peterhxk/CodeML_Hackathon_2025" target="_blank">View on GitHub</a></p>
{% endcapture %}
{% include project-block.html 
   title="MoodDetector" 
   meta="ResNet-152, Live Camera Feed"
   content=mood_content %}

{% capture itrack_content %}

<p><strong>Tech:</strong> AWS Lambda, API Gateway, DynamoDB, Flask, OAuth 2.0, OpenAI, Google Sheets API</p>
<ul>
  <li>LLM-powered job application tracker shipped to the Chrome Web Store, reaching 35+ users</li>
  <li>Flask backend on AWS Lambda with API Gateway, OAuth 2.0 auth, real-time DynamoDB sync, and Google Sheets API integration</li>
</ul>
<p style="text-align:center; margin-top: 1rem;">
  <iframe width="560" height="315" src="https://www.youtube.com/embed/KrnUM2nuuWE" frameborder="0" allowfullscreen style="max-width: 100%;"></iframe>
</p>
{% endcapture %}
{% include project-block.html 
   title="ITrackApply Chrome Extension" 
   meta="35+ users"
   content=itrack_content %}

</div>

### **Certifications**

- AWS Certified Solutions Architect - Professional
- AWS Certified Solutions Architect - Associate

For more of my experiences, please check out my **CV**!!

{% comment %} TODO(Peter): add bouldering or football? {% endcomment %}
In my free time, I enjoy **gaming**, playing **basketball** and cooking **homemade cuisine**!
