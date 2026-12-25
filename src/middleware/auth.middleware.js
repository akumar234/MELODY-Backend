const jwt = require("jsonwebtoken");

function extractToken(req) {
  if (req.cookies?.token) return req.cookies.token;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function authArtist(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ message: "Unauthorised" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "artist") {
      return res.status(403).json({ message: "You don't have access" });
    }

    req.user = decoded;
    next();
  } catch (err) {
    console.log(err);
    return res.status(401).json({ message: "Unauthorised" });
  }
}

async function authUser(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      message: "Unauthorised ",
    });
  }

  try{
    const decoded= jwt.verify(token, process.env.JWT_SECRET);
    
    if(decoded.role !=='user'){

// decoded.role !=='user' && decoded.role !=='artist' for upgrade

        return res.status(403).json({message:"You don't have access"})
    }

    req.user =decoded;

    next();


  }catch(err){
     console.log(err);
    return res.status(401).json({
        message:"Unauthorised"
    })
  }
}

module.exports = { authArtist, authUser };
