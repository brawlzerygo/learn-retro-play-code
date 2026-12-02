--エンジェルO７
--Angel O7
--Learn Retro edison version: the lock is remembered on the card, so it comes back after Book of Moon then Book of Taiyou and after a temporary banish (Interdimensional Matter Transporter); a Flip Summon ends it (Edison rulings for Angel O7).
local s,id=GetID()
function s.initial_effect(c)
	--act limit: remember the Tribute Summon
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e1:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e1:SetCode(EVENT_SUMMON_SUCCESS)
	e1:SetOperation(s.regop)
	c:RegisterEffect(e1)
	--a Flip Summon ends it
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e2:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e2:SetCode(EVENT_FLIP_SUMMON_SUCCESS)
	e2:SetOperation(function(e) e:GetHandler():ResetFlagEffect(id) end)
	c:RegisterEffect(e2)
	--the lock, while face-up with the flag
	local e3=Effect.CreateEffect(c)
	e3:SetType(EFFECT_TYPE_FIELD)
	e3:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
	e3:SetCode(EFFECT_CANNOT_ACTIVATE)
	e3:SetRange(LOCATION_MZONE)
	e3:SetTargetRange(1,1)
	e3:SetCondition(function(e) local c=e:GetHandler() return c:IsFaceup() and c:HasFlagEffect(id) end)
	e3:SetValue(s.aclimit)
	c:RegisterEffect(e3)
	--banished for good: forget it
	local e4=Effect.CreateEffect(c)
	e4:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e4:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e4:SetCode(EVENT_REMOVE)
	e4:SetOperation(function(e) local c=e:GetHandler() if not c:IsReason(REASON_TEMPORARY) then c:ResetFlagEffect(id) end end)
	c:RegisterEffect(e4)
end
function s.regop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if not c:IsTributeSummoned() then return end
	--kept through face-down and a temporary banish; a real banish clears it (e4)
	c:RegisterFlagEffect(id,RESET_EVENT|RESET_TOGRAVE|RESET_TOHAND|RESET_TODECK|RESET_OVERLAY,0,1)
end
function s.aclimit(e,re,tp)
	return re:IsMonsterEffect()
end
