import { Link } from "react-router-dom";
import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

import Button from "../common/Button";

// What browsers and password managers should fill in each field.
const AUTOCOMPLETE = {
    username: "username",
    email: "email"
};

function autoCompleteFor(field, mode) {
    if (field.type === "password") {
        return mode === "login" ? "current-password" : "new-password";
    }

    return AUTOCOMPLETE[field.name] ?? "on";
}

function AuthForm({
    mode,
    title,       
    description,
    fields,
    buttonText,
    footerText,
    footerLinkText,
    footerLink
}) {

    const [values, setValues] = useState({});
    const [error, setError] = useState("");

    // Ties each label to its input, so screen readers name the fields.
    const formId = useId();

    const navigate = useNavigate();

    const { login, register } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (mode === "login") {
            const result = await login(values);

            if (!result.success) {
                setError(result.message);
                return;
            }
        }
        else {
            const result = await register(values);

            if (!result.success) {
                setError(result.message);
                return;
            }
        }

        // New accounts get the optional setup steps first.
        navigate(mode === "login" ? "/feed" : "/welcome", { replace: true });
    };

    return (
        <div
            className="
                rounded-3xl
                border
                border-white/10
                bg-white/5
                p-8
                shadow-xl
            "
        >

            <h1
                className="
                    text-3xl
                    font-bold
                    text-white
                "
            >
                {title}
            </h1>


            <p
                className="
                    mt-2
                    text-zinc-400
                "
            >
                {description}
            </p>

            {error && (
                <div
                    role="alert"
                    className="
                        mt-6
                        rounded-xl
                        border
                        border-red-500/20
                        bg-red-500/10
                        px-4
                        py-3
                        text-sm
                        text-red-400
                    "
                >
                    {error}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="
                    mt-8
                    space-y-5
                "
            >

                {fields.map((field) => (

                    <div key={field.name}>

                        <label
                            htmlFor={`${formId}-${field.name}`}
                            className="
                                mb-2
                                block
                                text-sm
                                text-zinc-400
                            "
                        >
                            {field.label}
                        </label>


                        <input
                            id={`${formId}-${field.name}`}
                            name={field.name}
                            type={field.type}
                            autoComplete={autoCompleteFor(field, mode)}
                            placeholder={field.placeholder}
                            maxLength={field.maxLength}
                            pattern={field.pattern}
                            title={field.pattern ? field.hint : undefined}
                            aria-describedby={field.hint ? `${formId}-${field.name}-hint` : undefined}
                            value={values[field.name] || ""}
                            onChange={(e) => 
                                setValues({
                                    ...values, 
                                    [field.name]: e.target.value
                                })}
                            className="
                                w-full
                                rounded-xl
                                border
                                border-white/10
                                bg-[#15151C]
                                px-4
                                py-3
                                text-white
                                outline-none
                                transition
                                focus:border-purple-500
                            "
                        />

                        {field.hint && (
                            <p
                                id={`${formId}-${field.name}-hint`}
                                className="
                                    mt-2
                                    text-xs
                                    text-zinc-500
                                "
                            >
                                {field.hint}
                            </p>
                        )}

                    </div>

                ))}


                <Button type="submit" className="w-full">
                    {buttonText}
                </Button>

            </form>


            <p
                className="
                    mt-8
                    text-center
                    text-sm
                    text-zinc-400
                "
            >

                {footerText}{" "}

                <Link
                    to={footerLink}
                    className="
                        font-medium
                        text-purple-400
                        hover:text-purple-300
                    "
                >
                    {footerLinkText}
                </Link>

            </p>

        </div>
    );

}

export default AuthForm;