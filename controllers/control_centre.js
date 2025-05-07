

const extractFirstLine = (rawData) => {
    // Split the raw data by newline and get the first line
    const firstLine = rawData.split('\n')[0].trim(); // You can use '\r\n' if it's Windows-style newlines
    return firstLine;
};

const stripMultipartHeaders = (chunkBuffer) => {

    
  

    const boundary = extractFirstLine(chunkBuffer.toString()); // Replace with your actual boundary
    const boundaryIndex = chunkBuffer.indexOf(boundary);

    if (boundaryIndex === -1) {
        // No boundary found, assume the chunk is raw binary data
        return chunkBuffer;
    }

    // Find the end of the headers
    const headerEnd = chunkBuffer.indexOf('\r\n\r\n', boundaryIndex);
    if (headerEnd === -1) {
        console.error('Header end not found in chunk');
        return chunkBuffer; // Return the original chunk if headers are not found
    }

    // Extract the binary data (skip headers and empty line)
    const binaryDataStart = headerEnd + 4; // Skip '\r\n\r\n'
    return chunkBuffer.slice(binaryDataStart);
};


module.exports = {extractFirstLine, stripMultipartHeaders}