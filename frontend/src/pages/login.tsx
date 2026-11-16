import { useState, FormEvent, ChangeEvent } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Typography } from "@/components/ui/typography";
import { Container } from "@/components/ui/container";
import { Alert } from "@/components/ui/alert";
import LoadingSpinner from "@/components/ui/loading-indicator";

const Login = () => {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const navigate = useNavigate();
  const location = useLocation();
  const fromLocation = location.state?.from?.pathname || '/home';
  const { login } = useAuth();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    
    try {
      const success = await login(email, password, rememberMe);
      
      if (success) {
        navigate(fromLocation);
      } else {
        setError("Login failed. Please check your credentials.");
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("An error occurred during login. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Container className="min-h-screen">
      <Card className="p-2 sm:p-4 w-[320px]">
        <Typography variant="h2" className="my-4 text-center w-full">
          Login
        </Typography>
        {error && (
          <Alert
            variant="error"
            className="mt-4"
            title="Error"
            description={error}
          />
        )}
        <form onSubmit={handleSubmit}>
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
            disabled={isLoading}
          />
          <Input
            id="password"
            type="password"
            placeholder="Password"
            className="w-full p-2 mb-4"
            value={password}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setPassword(e.target.value)
            }
            required
            disabled={isLoading}
          />
          
          <div className="flex items-center mb-4">
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isLoading}
              className="h-4 w-4 text-primary rounded border-gray-300 focus:ring-primary"
            />
            <label htmlFor="remember-me" className="ml-2 block text-sm text-foreground">
              Remember me
            </label>
          </div>
          
          <Button
            type="submit"
            className="w-full p-2 rounded mt-2"
            variant={"default"}
            disabled={isLoading}
          >
            {isLoading ? <LoadingSpinner className="w-5 h-5" /> : "Login"}
          </Button>
          <Button
            type="button"
            onClick={() => navigate("/register")}
            className="w-full p-2 mt-1"
            variant={"outline"}
            disabled={isLoading}
          >
            Don't have an account? Register
          </Button>
        </form>
      </Card>
    </Container>
  );
};

export default Login;
