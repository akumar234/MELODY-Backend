const userModel=require('../models/user.model')
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function getCookieOptions() {
    const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER);
    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        path: '/'
    };
}

function extractToken(req) {
    if (req.cookies?.token) return req.cookies.token;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    return null;
}

async function registerUser(req,res){

    const {username, email, password, role="user"} = req.body;

    const isUserAlreadyExist= await userModel.findOne({
        $or:[
            {username},
            {email}
        ]
    });

    if(isUserAlreadyExist){
        return res.status(409).json({
            message:"User already exist"
        });
    };
    
    const hash = await bcrypt.hash(password, 10)

    const user = await userModel.create({
        username,
        email,
        password:hash,
        role
    });

    const token =jwt.sign({
        id:user._id,
        role:user.role

    }, process.env.JWT_SECRET);

    res.cookie("token", token, getCookieOptions())

    res.status(201).json({
        message:"User created successfully",
        token,
        user:{
            id:user._id,
            username:user.username,
            email:user.email,
            role:user.role
        }
    })
};

async function loginUser(req,res){

    const  {username, email, password}= req.body;

    const user = await userModel.findOne({
            $or:[
                 {username},
                 {email}
            ]
    });

    if(!user){
        return res.status(401).json({message:"Invalid credantials"})
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if(!isPasswordValid){
           return res.status(401).json({message:"Invalid credantials"})
    }
    const token=jwt.sign({
        id:user._id,
        role:user.role
    },process.env.JWT_SECRET);

    res.cookie("token", token, getCookieOptions());

    res.status(200).json({
        message:"User loggedin successfully",
        token,
        user:{
            id:user._id,
            username:user.username,
            email:user.email,
            role:user.role
        }
    })
}

async function logoutuser(req,res){
  res.clearCookie('token', getCookieOptions());
  res.status(200).json({message:"User logged out successfully"});
}

async function getMe(req, res) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ message: "Unauthorised" });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await userModel.findById(decoded.id).select("_id username email role");
    if (!user) {
      return res.status(401).json({ message: "Unauthorised" });
    }
    return res.status(200).json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    return res.status(401).json({ message: "Unauthorised" });
  }
}

module.exports={registerUser, loginUser, logoutuser, getMe}