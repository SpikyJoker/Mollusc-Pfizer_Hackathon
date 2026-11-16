import { useState, FormEvent, ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Typography } from "@/components/ui/typography";
import { Container } from "@/components/ui/container";
import { Alert } from "@/components/ui/alert";

interface RegisterError {
  detail?: string;
  response?: {
    data?: {
      detail?: string;
    };
  };
  message?: string;
}

const Register = () => {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [firstName, setFirstName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [phone_number, setPhone] = useState<string>("");
  const [error, setError] = useState<string>("");
  const navigate = useNavigate();
  const [user_type, setUserType] = useState<string>("individual");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }
    if (!/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[-+_!@#$%^&*., ?]).+$/.test(password)) {
      setError("Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character");
      return;
    }
    try {
      await axios.post("http://localhost:8000/register/", {
        email,
        password_hash: password,
        first_name: firstName,
        last_name: lastName,
        phone_number,
      });
      navigate("/login");
    } catch (err) {
      const error = err as RegisterError;
      setError(error.response?.data?.detail || "Registration failed");
    }

  };

  return (
    <Container className="min-h-screen">
      <Card className="p-2 sm:p-4 w-[320px]">
        <Typography variant="h2" className="my-4 text-center w-full">
          Register
        </Typography>
        {error && (
          <Alert
            variant="error"
            className="mt-4"
            title="Error"
            description={error}
          ></Alert>
        )}
        <select value={user_type} onChange={(e) => setUserType(e.target.value)} className="w-full p-2 mb-4 border-border border-2 rounded">
          <option value="individual">Individual</option>
          <option value="business">Business</option>
        </select>
        <form onSubmit={handleSubmit}>
          {user_type === "business" && (
          <>
            <Input
              id="businessName"
              type="text"
              placeholder="Business Name"
              className="w-full p-2 mb-4"
              value={firstName}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setFirstName(e.target.value)
              }
              required
            />
            <Input
                id="userName"
                type="text"
                placeholder="User Name"
                className="w-full p-2 mb-4"
                value={lastName}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setLastName(e.target.value)
                }
                required
              />
            </>
        )}
        {user_type === "individual" && (
          <>
            <Input
              id="firstName"
              type="text"
              placeholder="First Name"
              className="w-full p-2 mb-4"
              value={firstName}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setFirstName(e.target.value)
              }
              required
            />
            <Input
              id="lastName"
              type="text"
              placeholder="Last Name"
              className="w-full p-2 mb-4"
              value={lastName}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setLastName(e.target.value)
              }
              required
            />
          </>
        )}
          <Input
            id="email"
            type="email"
            placeholder="Email"
            className="w-full p-2 mb-4"
            value={email}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setEmail(e.target.value)
            }
            required
          />
          <div className="flex-col flex items-center mb-4 gap-1 group h-fit">
            <Input
              id="password"
              type="password"
              placeholder="Password"
              className="w-full p-2"
              value={password}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setPassword(e.target.value)
              }
              required
            />
            <Typography variant="mutedText" className="text-sm opacity-90 group-focus-within:opacity-100">
            Password must be at least 8 characters long, contain at least one uppercase letter, one lowercase letter, one number, and one special character.
            </Typography>
          </div>
          
          <Input
            id="phone_number"
            type="text"
            placeholder="Phone - Optional"
            className="w-full p-2 mb-4"
            value={phone_number}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setPhone(e.target.value)
            }
          />
          <Button
            type="submit"
            className="w-full p-2 rounded mt-2"
            variant={"default"}
          >
            Register
          </Button>
          <Button
            type="button"
            onClick={() => navigate("/login")}
            className="w-full p-2 mt-1"
            variant={"outline"}
          >
            Already have an account? Login
          </Button>
        </form>
      </Card>
    </Container>
  );
};

export default Register;
