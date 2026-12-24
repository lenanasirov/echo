import AuthForm from "../components/auth/AuthForm";
import { USERNAME_MAX_LENGTH, USERNAME_RULE } from "../utils/profile";

function Register() {

    return (
        <AuthForm
            mode="register"
            title="Create your Echo account"
            description="Every moment has a soundtrack. Let's get started."
            fields={[
                {
                    name: "username",
                    label: "Username",
                    type: "text",
                    placeholder: "your_name",
                    hint: USERNAME_RULE,
                    maxLength: USERNAME_MAX_LENGTH,
                    pattern: "[A-Za-z0-9_.]+"
                },
                {
                    name: "email",
                    label: "Email",
                    type: "email",
                    placeholder: "you@example.com"
                },
                {
                    name: "password",
                    label: "Password",
                    type: "password",
                    placeholder: "••••••••"
                }
            ]}
            buttonText="Create Account"
            footerText="Already have an account?"
            footerLinkText="Sign In"
            footerLink="/login"
        />
    );
}

export default Register;