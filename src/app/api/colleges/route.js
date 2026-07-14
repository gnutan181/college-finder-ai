// src/app/api/colleges/route.js
import { collegesData } from "@/data/collegesData";
import { GoogleGenerativeAI } from "@google/generative-ai";

// const collegesData = [
//   {
//     id: 1,
//     name: "Delhi Institute of Technology",
//     location: "Delhi",
//     degree: "B.Tech",
//     specializations: ["CSE", "ECE", "Mechanical"],
//     ranking: "#5 in India",
//     fees: "₹2,50,000/year",
//   },
//   {
//     id: 2,
//     name: "Indraprastha University",
//     location: "Delhi",
//     degree: "B.Tech, MBA",
//     specializations: ["IT", "CSE", "BioTech"],
//     ranking: "#12 in India",
//     fees: "₹1,80,000/year",
//   },
//   {
//     id: 3,
//     name: "Delhi College of Engineering",
//     location: "Delhi",
//     degree: "B.Tech",
//     specializations: ["CSE", "Electrical", "Civil"],
//     ranking: "#8 in India",
//     fees: "₹2,00,000/year",
//   },
//   {
//     id: 4,
//     name: "Netaji Subhas University",
//     location: "Delhi",
//     degree: "B.Sc, B.Tech",
//     specializations: ["Physics", "Chemistry", "CSE"],
//     ranking: "#15 in India",
//     fees: "₹1,50,000/year",
//   },
//   {
//     id: 5,
//     name: "Sri Venkateswara College",
//     location: "Delhi",
//     degree: "B.Sc, B.Com",
//     specializations: ["Science", "Commerce"],
//     ranking: "#20 in India",
//     fees: "₹1,00,000/year",
//   },
//   {
//     id: 6,
//     name: "Jamia Millia Islamia",
//     location: "Delhi",
//     degree: "B.Tech, B.Sc",
//     specializations: ["Engineering", "Science"],
//     ranking: "#18 in India",
//     fees: "₹1,60,000/year",
//   },
//   {
//     id: 7,
//     name: "Ashoka University",
//     location: "Delhi",
//     degree: "B.A, B.Sc",
//     specializations: ["Liberal Arts", "Sciences"],
//     ranking: "#25 in India",
//     fees: "₹25,00,000/year",
//   },
//   {
//     id: 8,
//     name: "Delhi University",
//     location: "Delhi",
//     degree: "B.A, B.Sc, B.Com",
//     specializations: ["Humanities", "Science", "Commerce"],
//     ranking: "#22 in India",
//     fees: "₹80,000/year",
//   },
// ];

function filterColleges(query) {
  const lowerQuery = query.toLowerCase();
  const queryWords = lowerQuery.split(/\s+/).filter(word => word.length > 0);
  
  // Check for fee-related queries
  const feeMatch = query.match(/(?:fees?|budget|cost|price)?\s*(?:below|under|less than|below|upto|up to|max|maximum)?\s*([0-9,]+)/i);
  let maxFee = null;
  
  if (feeMatch && feeMatch[1]) {
    maxFee = parseInt(feeMatch[1].replace(/,/g, ''));
  }
  
  return collegesData.filter((college) => {
   
    if (maxFee !== null) {
      const feeAmount = parseInt(college.fees.replace(/[^0-9]/g, ''));
      if (feeAmount > maxFee) {
        return false;
      }
    }
    
    // Check if ANY word in the query matches ANY field
    const matchDegree = queryWords.some(word => 
      college.degree.toLowerCase().includes(word)
    );
    const matchLocation = queryWords.some(word => 
      college.location.toLowerCase().includes(word)
    );
    const matchSpecialization = queryWords.some(word =>
      college.specializations.some((spec) =>
        spec.toLowerCase().includes(word)
      )
    );
    const matchName = queryWords.some(word =>
      college.name.toLowerCase().includes(word)
    );
    const matchFees = queryWords.some(word =>
      ['budget', 'affordable', 'cheap', 'low', 'fees', 'cost', 'expensive', 'cheap'].includes(word)
    );


    if (maxFee !== null && !queryWords.some(w => ['budget', 'affordable', 'cheap', 'low', 'fees', 'cost'].includes(w))) {
      return true;
    }

    return (
      matchDegree || matchLocation || matchSpecialization || matchName || matchFees
    );
  });
}

export async function POST(request) {
  try {
    const { query } = await request.json();

    if (!query || query.trim() === "") {
      return new Response(
        JSON.stringify({ error: "Query cannot be empty" }),
        { status: 400 }
      );
    }

    const filteredColleges = filterColleges(query);

    if (filteredColleges.length === 0) {
      return new Response(
        JSON.stringify({
          error:
            "No colleges found matching your query. Try searching for a location or degree type.",
        }),
        { status: 404 }
      );
    }

    const collegesContext = filteredColleges
      .map(
        (c) =>
          `College: ${c.name}, Location: ${c.location}, Degree: ${c.degree}, Specializations: ${c.specializations.join(
            ", "
          )}, Ranking: ${c.ranking}, Fees: ${c.fees}`
      )
      .join("\n");

    const systemPrompt = `You are an expert college advisor. Based on the user's query and the filtered college data provided, 
give a detailed recommendation about which colleges match their requirements. Be specific about why each college is suitable, 
mention key details like rankings, fees, and specializations. Keep the response concise but informative.`;

    const userPrompt = `User Query: "${query}"

Available Colleges:
${collegesContext}

Please analyze the above colleges and provide personalized recommendations based on the user's query.`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });

    const stream = await model.generateContentStream([
      { text: systemPrompt },
      { text: userPrompt },
    ]);

    const encoder = new TextEncoder();
    let buffer = "";

    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of await stream.stream) {
            const text = chunk.text();
            controller.enqueue(encoder.encode(text));
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("API Error:", error);
    return new Response(
      JSON.stringify({
        error: error.message || "Failed to process your request",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
