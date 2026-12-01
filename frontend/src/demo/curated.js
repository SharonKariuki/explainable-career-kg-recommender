// ILLUSTRATIVE DEMO DATA, for presentation mode only (vite --mode demo). These are curated
// recommendations for the prepared demo profile, written to show the intended AjiraGuide
// experience. They are NOT produced by the recommendation engine, and no live code path reads
// this file: only src/demo/server.js does, and every response built from it carries
// `illustrative: true`, which the pages show as a small "Illustrative example" marker.
//
// Facts used about the student are only those in the demo profile: a Bachelor's degree in
// Computer Science, an interest in technology and computing, and the 21 skills listed. Career
// titles, codes and every skill to develop come from the real dataset (O*NET 31.0 and ESCO
// v1.1.0); tests check that each skill to develop exists in it.
//
// Per career: `skills` are the student's own skills (as typed) with how much the career needs
// each; `develop` lists skills to build, `level` 'foundation' (build first) or 'advanced'
// (specialised, once the foundations are in place), each with why it matters.

const CORE = 'Core requirement'
const IMPORTANT = 'Important'
const SUPPORTING = 'Supporting'

export const CURATED = {
  // Must match the profile skills of the recording's 'specific' stage, which these describe.
  profile: [
    'Python Programming', 'SQL', 'JavaScript', 'HTML', 'CSS', 'Data Structures and Algorithms', 'Database Management',
    'Statistics', 'Problem Solving', 'Git and Version Control', 'Linux', 'Machine Learning', 'Data Analysis',
    'Software Development', 'pandas', 'Scikit-learn', 'Power BI', 'PostgreSQL', 'Docker', 'React', 'Django',
  ],
  careers: [
    {
      code: '15-1252.00',
      fit: 'strong',
      reason:
        'Your profile covers the full path of building software: two programming languages, a front-end and a back-end framework, databases, version control and containers.',
      skills: [
        ['Python Programming', CORE], ['JavaScript', CORE], ['Software Development', CORE], ['Data Structures and Algorithms', CORE],
        ['Git and Version Control', CORE], ['Problem Solving', CORE], ['SQL', CORE], ['React', IMPORTANT], ['Django', IMPORTANT],
        ['PostgreSQL', IMPORTANT], ['Docker', IMPORTANT], ['Linux', SUPPORTING],
      ],
      story: {
        skills:
          'Software developers design, build and maintain applications, and you already hold most of the toolkit: Python and JavaScript to write code, React and Django to build both sides of an application, SQL and PostgreSQL to store its data, Git to work in a team and Docker to package what you build. Data structures and algorithms are what technical interviews for these roles test first.',
        background:
          'A Bachelor’s degree in Computer Science is the most common route into software development, and your interest in technology and computing points to the same place. Employers hiring graduate developers look for exactly this degree.',
        connection:
          'In the skills graph, your skills reach this career along several routes at once: your programming languages, your two frameworks and your database skills each link to its requirements. That breadth, rather than any single skill, is why it ranks first.',
        develop:
          'Start with the foundations of working on larger codebases: designing APIs, using design patterns and reading specifications before you code. Kubernetes and Terraform are more specialised; they become valuable once you deploy and run software in production.',
      },
      develop: [
        ['RESTful API', CORE, 'foundation', 'Most applications are now services that exchange data through APIs. It is the piece that connects a React front end to a Django back end.'],
        ['use software design patterns', CORE, 'foundation', 'Patterns are the shared vocabulary for structuring code so a team can extend it without breaking it.'],
        ['analyse software specifications', CORE, 'foundation', 'Turning written requirements into a design before coding is what lets a developer work on real projects with clients and teams.'],
        ['Kubernetes', IMPORTANT, 'advanced', 'You already package software with Docker; Kubernetes is how teams run and scale those containers in production.'],
        ['IBM Terraform', IMPORTANT, 'advanced', 'Infrastructure as code lets developers create servers and databases reproducibly instead of by hand.'],
      ],
    },
    {
      code: '15-2051.00',
      fit: 'strong',
      reason:
        'You have the complete data science core: pandas to prepare data, Scikit-learn and machine learning to model it, statistics to judge results, and Python and SQL to work with it.',
      skills: [
        ['pandas', CORE], ['Scikit-learn', CORE], ['Machine Learning', CORE], ['Statistics', CORE], ['Python Programming', CORE],
        ['Data Analysis', CORE], ['SQL', CORE], ['Power BI', IMPORTANT], ['PostgreSQL', SUPPORTING],
      ],
      story: {
        skills:
          'Data scientists turn data into predictions and decisions. Your skills cover each step of that work: SQL and PostgreSQL to get the data, pandas to clean and shape it, statistics and data analysis to understand it, Scikit-learn and machine learning to model it, and Power BI to present what you find.',
        background:
          'Computer Science gives you the programming and algorithmic grounding that data science builds on, and your interest in technology and computing fits a field that sits where computing meets analysis.',
        connection:
          'In the skills graph, pandas and Scikit-learn are among the tools most specific to this career, so they connect you to it more strongly than general skills would. Statistics and machine learning add a second, independent link.',
        develop:
          'Build the mathematical and data foundations first: NumPy, the calculations behind models, and checking data quality. PyTorch, Apache Spark and Snowflake are specialised tools for deep learning, very large data and cloud data platforms.',
      },
      develop: [
        ['NumPy', CORE, 'foundation', 'NumPy is the numerical library under pandas and Scikit-learn; knowing it directly makes your existing tools faster and easier to reason about.'],
        ['execute analytical mathematical calculations', CORE, 'foundation', 'Linear algebra and probability are what let you choose and tune a model rather than only call it.'],
        ['implement data quality processes', CORE, 'foundation', 'Real projects spend most of their time finding and fixing problems in data before any model is trained.'],
        ['PyTorch', CORE, 'advanced', 'Deep learning takes over where classical machine learning stops, for images, text and speech.'],
        ['Apache Spark', IMPORTANT, 'advanced', 'Spark processes data too large for one computer, which is common in banking, telecoms and e-commerce.'],
        ['Snowflake', IMPORTANT, 'advanced', 'Organisations increasingly keep their data in cloud warehouses like Snowflake, so data scientists query it there.'],
      ],
    },
    {
      code: '15-1254.00',
      fit: 'good',
      reason:
        'HTML, CSS, JavaScript and React let you build the interface of a website, and Django with PostgreSQL lets you build the server and database behind it.',
      skills: [
        ['HTML', CORE], ['CSS', CORE], ['JavaScript', CORE], ['React', CORE], ['Django', IMPORTANT], ['PostgreSQL', IMPORTANT],
        ['Git and Version Control', IMPORTANT], ['Python Programming', SUPPORTING],
      ],
      story: {
        skills:
          'Web developers build and maintain websites and web applications. You can already work on both sides: HTML, CSS, JavaScript and React for what users see, and Django with PostgreSQL for the server and data behind it, which makes you a full-stack candidate.',
        background:
          'Your Computer Science degree covers the programming and networking concepts the web runs on, and an interest in technology and computing suits a field where the tools change every few years.',
        connection:
          'In the skills graph, your front-end skills (HTML, CSS, JavaScript and React) all connect to this career’s web programming requirements, and Django adds a link through its back-end requirements. It ranks just below Software Developers because it uses a narrower part of your profile.',
        develop:
          'First make sure what you build works for every user: responsive layouts, web standards and clean APIs between front end and back end. GraphQL and Vue.js are specialised technologies that widen the projects and teams you can join.',
      },
      develop: [
        ['maintain responsive design', CORE, 'foundation', 'Most people browse on their phones, so a site has to adapt to every screen size.'],
        ['World Wide Web Consortium standards', CORE, 'foundation', 'Web standards, including accessibility, make a site work in every browser and for people with disabilities.'],
        ['RESTful API', CORE, 'foundation', 'A well-designed API is how your React front end and Django back end exchange data cleanly.'],
        ['GraphQL', CORE, 'advanced', 'GraphQL lets a front end ask for exactly the data it needs, and many modern web teams use it.'],
        ['Vue.js', IMPORTANT, 'advanced', 'A second front-end framework widens the teams and projects you can join.'],
      ],
    },
    {
      code: '15-2051.01',
      fit: 'good',
      reason:
        'Power BI with SQL is the core toolkit of business intelligence, and your statistics and data analysis skills let you explain what the numbers mean.',
      skills: [
        ['Power BI', CORE], ['SQL', CORE], ['Data Analysis', CORE], ['Statistics', CORE], ['PostgreSQL', IMPORTANT], ['pandas', IMPORTANT],
        ['Database Management', IMPORTANT], ['Python Programming', SUPPORTING],
      ],
      story: {
        skills:
          'Business intelligence analysts turn company data into reports and dashboards that managers act on. Power BI is one of the main tools of the job, SQL is how BI analysts pull data, and statistics with data analysis let you tell a real trend from noise.',
        background:
          'Computer Science makes the technical half of BI straightforward: databases, queries and automation. The business half is the part this career would add to your degree.',
        connection:
          'In the skills graph, Power BI connects you to this career most directly, as one of its defining tools. SQL, PostgreSQL and database management add links through its data requirements.',
        develop:
          'The foundation to build is the business side: understanding what decision a report supports, and the language of revenue, cost and margin. Snowflake, Looker and Power Automate are specialised tools for cloud data, a second BI platform and automated reporting.',
      },
      develop: [
        ['perform business analysis', CORE, 'foundation', 'BI starts with turning a manager’s question into the right measure; without it, dashboards answer the wrong question.'],
        ['Economics and Accounting', IMPORTANT, 'foundation', 'Revenue, cost and margin are the language most BI reports are written in.'],
        ['Snowflake', CORE, 'advanced', 'BI teams increasingly query cloud warehouses like Snowflake instead of a single database.'],
        ['Google Looker Analytics', IMPORTANT, 'advanced', 'A second BI platform beside Power BI opens roles at companies that standardised on it.'],
        ['Microsoft Power Automate', IMPORTANT, 'advanced', 'Automating recurring reports frees time for analysis, and it works alongside Power BI.'],
      ],
    },
    {
      code: '15-1251.00',
      fit: 'good',
      reason:
        'Your programming fundamentals are strong: two languages, data structures and algorithms, version control and problem solving.',
      skills: [
        ['Python Programming', CORE], ['JavaScript', CORE], ['Data Structures and Algorithms', CORE], ['Problem Solving', CORE],
        ['Git and Version Control', CORE], ['Software Development', IMPORTANT], ['HTML', SUPPORTING], ['CSS', SUPPORTING],
      ],
      story: {
        skills:
          'Computer programmers write, test and fix the code that turns designs into working programs. That is the most code-centred work in this list, and it rewards your grounding in data structures, algorithms and problem solving as much as the languages you know.',
        background:
          'A Computer Science degree is built around exactly these fundamentals: algorithms, data structures and writing correct programs.',
        connection:
          'In the skills graph, your languages and Git connect directly to this career’s tools. It ranks below Software Developers and Web Developers because it draws on less of your design, framework and data work.',
        develop:
          'The foundations are about working with code you did not write: debugging, reading specifications and planning logic. Visual Studio and automated migration are more specialised, used in enterprise and legacy systems.',
      },
      develop: [
        ['Debugging software', CORE, 'foundation', 'Much of a programmer’s time goes into finding and fixing faults, often in code someone else wrote.'],
        ['analyse software specifications', CORE, 'foundation', 'Programmers work from written specifications, so reading them precisely prevents building the wrong thing.'],
        ['create flowchart diagram', IMPORTANT, 'foundation', 'Planning logic as a flowchart catches mistakes before they become code.'],
        ['Microsoft Visual Studio', IMPORTANT, 'advanced', 'Many enterprise codebases, especially in C# and .NET, are built and maintained in Visual Studio.'],
        ['develop automated migration methods', CORE, 'advanced', 'Moving data and code between old and new systems automatically is common, specialised work in established organisations.'],
      ],
    },
    {
      code: '15-1299.08',
      fit: 'possible',
      reason:
        'Docker, Linux and Git are the starting point of cloud and DevOps work, and your programming lets you automate it.',
      skills: [
        ['Linux', CORE], ['Docker', IMPORTANT], ['Git and Version Control', IMPORTANT], ['Python Programming', IMPORTANT],
        ['Problem Solving', CORE], ['Software Development', IMPORTANT], ['PostgreSQL', SUPPORTING],
      ],
      story: {
        skills:
          'Computer systems engineers and architects design how applications, servers and networks fit together; O*NET lists cloud architecture titles under this occupation. Linux is the operating system most servers run, Docker is how applications are packaged for them, and Git with Python is how infrastructure work gets automated.',
        background:
          'Computer Science covers operating systems and networks, the base this career builds on. Your interest in technology and computing matches a role that keeps up with how systems are run.',
        connection:
          'In the skills graph, Docker and Linux connect you to this career’s infrastructure requirements. Most of its other requirements, such as system design and integration, are not yet on your profile, which is why it is a possible match rather than a good one.',
        develop:
          'Start with how systems fit together: integrating components, designing information systems and testing them as a whole. Kubernetes, Terraform and Jenkins are the specialised DevOps toolchain for running, provisioning and continuously deploying software.',
      },
      develop: [
        ['integrate system components', CORE, 'foundation', 'Making separate services, databases and servers work together is the heart of this role.'],
        ['design information system', CORE, 'foundation', 'Architects decide how a system is laid out before it is built, which needs a design method.'],
        ['manage system testing', IMPORTANT, 'foundation', 'Systems have to be tested as a whole, not only as separate parts.'],
        ['Kubernetes', CORE, 'advanced', 'Kubernetes runs and scales Docker containers across many servers, the standard way cloud applications are operated.'],
        ['IBM Terraform', CORE, 'advanced', 'Terraform defines cloud infrastructure as code, so environments can be rebuilt reliably.'],
        ['Jenkins CI', IMPORTANT, 'advanced', 'Continuous integration tests and deploys every change automatically, the core practice of DevOps.'],
      ],
    },
    {
      code: '15-1243.01',
      fit: 'possible',
      reason:
        'SQL, PostgreSQL and database management cover querying and storing data, and Power BI covers reporting on it; a data warehouse sits between the two.',
      skills: [
        ['SQL', CORE], ['PostgreSQL', CORE], ['Database Management', CORE], ['Power BI', IMPORTANT], ['Data Analysis', IMPORTANT],
        ['Python Programming', SUPPORTING],
      ],
      story: {
        skills:
          'Data warehousing specialists design the stores that bring an organisation’s data together for analysis. You know both ends of that pipeline already: querying and managing databases, and reporting from them in Power BI.',
        background:
          'Your Computer Science degree covers databases and data modelling, the base of this career.',
        connection:
          'In the skills graph, your database skills connect directly to this career’s requirements. The warehouse-specific skills that connect most strongly are not on your profile yet, so it is a possible match.',
        develop:
          'Build the foundations of warehouse design first: how analytical stores differ from application databases, and how to diagram and document them. Informatica and Tableau are specialised tools for moving data between systems and for reporting on the warehouse.',
      },
      develop: [
        ['data warehouse', CORE, 'foundation', 'Warehouses are organised differently from application databases, for analysis across years of data.'],
        ['create database diagrams', CORE, 'foundation', 'Diagrams are how a warehouse design is agreed and explained before it is built.'],
        ['write database documentation', IMPORTANT, 'foundation', 'Analysts across the organisation rely on documentation to use the warehouse correctly.'],
        ['Informatica software', IMPORTANT, 'advanced', 'Informatica is a widely used tool for extracting, transforming and loading data into warehouses.'],
        ['Tableau', IMPORTANT, 'advanced', 'Tableau is a second major reporting tool that sits on top of warehouses.'],
      ],
    },
    {
      code: '15-1211.00',
      fit: 'possible',
      reason:
        'Problem solving and data analysis, with a developer’s understanding of how software and databases are built, are a base for analysing what systems an organisation needs.',
      skills: [
        ['Problem Solving', CORE], ['Data Analysis', CORE], ['Software Development', IMPORTANT], ['SQL', IMPORTANT],
        ['Database Management', IMPORTANT], ['Power BI', SUPPORTING], ['Python Programming', SUPPORTING],
      ],
      story: {
        skills:
          'Computer systems analysts study how an organisation works and design the systems it needs. Your problem solving and data analysis are central to that, and knowing how software and databases are built helps you propose systems that can really be delivered.',
        background:
          'Computer Science gives you the technical side of this role. The other side, understanding business processes, is what the role would add.',
        connection:
          'In the skills graph, your analytical and database skills connect to this career. Its most specific requirements, about requirements and business processes, are not on your profile yet, so it is a possible match.',
        develop:
          'The foundations are analysis skills: defining requirements, analysing business processes and modelling data. Jira and ServiceNow are specialised platforms that many organisations use to manage this work.',
      },
      develop: [
        ['define technical requirements', CORE, 'foundation', 'Systems analysts turn what people need into precise requirements that developers can build from.'],
        ['analyse business processes', CORE, 'foundation', 'A system can only improve a process the analyst understands, step by step.'],
        ['create data models', CORE, 'foundation', 'Data models show how a system will store and relate its information, before any database is built.'],
        ['Atlassian JIRA', IMPORTANT, 'advanced', 'Jira is how many software teams track requirements and work.'],
        ['ServiceNow', IMPORTANT, 'advanced', 'ServiceNow runs IT processes in many large organisations, so analysts often design within it.'],
      ],
    },
    {
      code: '15-1253.00',
      fit: 'possible',
      reason:
        'Python, JavaScript, Git, Linux and Docker are what automated software testing is built with, which makes testing a practical way into software teams.',
      skills: [
        ['Python Programming', CORE], ['JavaScript', IMPORTANT], ['Software Development', IMPORTANT], ['Problem Solving', CORE],
        ['Git and Version Control', IMPORTANT], ['Linux', SUPPORTING], ['Docker', SUPPORTING],
      ],
      story: {
        skills:
          'Software quality assurance analysts and testers make sure software works before users see it. Modern testing is largely written in code, so your Python, JavaScript and software development skills apply directly, and Git, Linux and Docker are the environment tests run in.',
        background:
          'Computer Science prepares you to understand where software tends to fail, which is the core of good testing.',
        connection:
          'In the skills graph, your programming skills connect to this career through its automation requirements. Its testing-specific tools are not on your profile yet, so it is a possible match.',
        develop:
          'Start with how testing is planned and carried out, and with Postman for testing APIs. Playwright and JMeter are specialised tools for automating browser tests and for load testing.',
      },
      develop: [
        ['plan software testing', CORE, 'foundation', 'Deciding what to test, and when, is what makes testing effective rather than random.'],
        ['execute software tests', CORE, 'foundation', 'Running tests carefully and recording results is the daily work of the role.'],
        ['Postman', CORE, 'foundation', 'Postman is the standard tool for testing APIs, which most applications now depend on.'],
        ['Microsoft Playwright', CORE, 'advanced', 'Playwright automates tests in real browsers, and your JavaScript makes it quick to learn.'],
        ['Apache JMeter', CORE, 'advanced', 'JMeter tests how software behaves under heavy load, before real users find out.'],
      ],
    },
    {
      code: '15-1221.00',
      fit: 'possible',
      reason:
        'Machine learning, Scikit-learn and statistics are the starting point of AI research, though the role itself is research-led.',
      skills: [
        ['Machine Learning', CORE], ['Scikit-learn', CORE], ['Python Programming', CORE], ['Statistics', IMPORTANT],
        ['Data Structures and Algorithms', IMPORTANT], ['pandas', IMPORTANT],
      ],
      story: {
        skills:
          'Computer and information research scientists invent new computing methods, including new machine learning techniques. Your machine learning, Scikit-learn and statistics give you the starting point, and algorithms are central to research in computing.',
        background:
          'A Bachelor’s in Computer Science is the first step; research roles usually also expect a master’s or doctorate, which is why this is a longer-term path.',
        connection:
          'In the skills graph, your machine learning skills connect to this career. Most of its requirements are about conducting research, which is why it ranks last in your list despite those links.',
        develop:
          'The foundation for this career is research itself: reading the literature and conducting studies. PyTorch and Hugging Face are the specialised tools most current AI research is done with.',
      },
      develop: [
        ['conduct literature research', CORE, 'foundation', 'Research starts from knowing what has already been tried, which means reading published work systematically.'],
        ['conduct scholarly research', CORE, 'foundation', 'Designing, running and publishing studies is the core of a research career.'],
        ['PyTorch', CORE, 'advanced', 'PyTorch is the framework most machine learning research is written in.'],
        ['Hugging Face', CORE, 'advanced', 'Hugging Face hosts the models and tools behind most current work on language and vision models.'],
      ],
    },
  ],
}
