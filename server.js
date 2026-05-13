const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to read raw XML text payloads from SAP Ariba
app.use(express.text({ type: ['text/xml', 'application/xml', 'text/plain'] }));

app.post('/validate-slp', (req, res) => {
    const xmlPayload = req.body || '';
    console.log("--- Received Payload From SAP SLP ---");
    console.log(xmlPayload);

    // 1. Extract values using regular expressions
    const eidMatch = xmlPayload.match(/<(?:urn:)?QuestionID>cus_EmiratesID<\/(?:urn:)?QuestionID>\s*<(?:urn:)?AnswerValue>([\s\S]*?)<\/(?:urn:)?AnswerValue>/);
    const tlMatch = xmlPayload.match(/<(?:urn:)?QuestionID>cus_TradeLicense<\/(?:urn:)?QuestionID>\s*<(?:urn:)?AnswerValue>([\s\S]*?)<\/(?:urn:)?AnswerValue>/);

    const extractedEID = eidMatch ? eidMatch[1].trim() : null;
    const extractedTL = tlMatch ? tlMatch[1].trim() : null;

    // 2. Define validation rules
    const eidRegex = /^784-[0-9]{4}-[0-9]{7}-[0-9]{1}$/; 
    let validationErrors = [];

    // Check Emirates ID format if provided
    if (extractedEID && !eidRegex.test(extractedEID)) {
        validationErrors.push(`
            <urn:ValidationErrors>
                <urn:QuestionID>cus_EmiratesID</urn:QuestionID>
                <urn:ErrorMessage>Format Error: Must be 15 digits formatted as 784-YYYY-NNNNNNN-C</urn:ErrorMessage>
            </urn:ValidationErrors>
        `);
    }

    // Check Trade License format if provided (Example: Must be numeric and 5-8 digits long)
    const tlRegex = /^[0-9]{5,8}$/;
    if (extractedTL && !tlRegex.test(extractedTL)) {
        validationErrors.push(`
            <urn:ValidationErrors>
                <urn:QuestionID>cus_TradeLicense</urn:QuestionID>
                <urn:ErrorMessage>Format Error: UAE Trade License must be a numeric value between 5 and 8 digits.</urn:ErrorMessage>
            </urn:ValidationErrors>
        `);
    }

    // 3. Build Synchronous SOAP Response
    res.setHeader('Content-Type', 'text/xml');
    
    if (validationErrors.length > 0) {
        // Return FAILED status to stop the form submission in SAP UI
        return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="xmlsoap.org" xmlns:urn="urn:Ariba:SupplierManagement:v1">
   <soapenv:Body>
      <urn:SupplierRegistrationValidationResponse>
         <urn:Status>FAILED</urn:Status>
         ${validationErrors.join('\n')}
      </urn:SupplierRegistrationValidationResponse>
   </soapenv:Body>
</soapenv:Envelope>`);
    }

    // Return SUCCESS if everything clears structural checks
    return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="xmlsoap.org" xmlns:urn="urn:Ariba:SupplierManagement:v1">
   <soapenv:Body>
      <urn:SupplierRegistrationValidationResponse>
         <urn:Status>SUCCESS</urn:Status>
      </urn:SupplierRegistrationValidationResponse>
   </soapenv:Body>
</soapenv:Envelope>`);
});

app.listen(PORT, () => console.log(`Validation Engine live on port ${PORT}`));
